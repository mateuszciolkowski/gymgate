/**
 * SyncManager - Background synchronization manager
 * Synchronizes local data with the server in the background.
 */

import { localStore, type LocalChange, type SyncOperation } from "./localStore";
import { authFetch, getAuthHeaders } from "./auth";
import { asStored, refreshedWorkouts } from "./workoutsRefresh";
import { API_BASE } from "@/config/api";
import type { WorkoutPlan } from "@/types";

const SYNC_INTERVAL = 2 * 60 * 1000; // 2 minutes
const MAX_RETRIES = 3;
/** A 5xx uses up at most one retry in this time. */
const RETRY_COUNT_INTERVAL_MS = 60 * 1000;
const TRANSIENT_STATUSES = new Set([408, 425, 429, 502, 503, 504]);
// How many sync cycles an operation may wait for its parent temp-ID to resolve.
// Same value as MAX_RETRIES — at a 2 min sync interval that's ~6 minutes of
// waiting. If the mapping still doesn't exist after that (e.g. the parent
// operation permanently failed), the child will never resolve. Instead of
// blocking the queue (and with it, fetching fresh data) forever, we mark
// it as permanently failed — the data stays in IndexedDB and surfaces in the banner.
const MAX_UNRESOLVED_SYNC_CYCLES = 3;

type SyncCallback = () => void;
type SyncFailureCallback = (operations: SyncOperation[]) => void;
type WorkoutNotFoundCallback = (workoutId: string) => void;
type TempIdMap = Map<string, string>;
export type QueuedChange = Omit<SyncOperation, "id" | "timestamp" | "retries">;
/** The answer of our API to a change, body already read. */
export interface ServerAnswer {
  ok: boolean;
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

// Records other changes may refer to by an id made on this device: those wait until the record itself is sent.
const REFERENCED_ENTITIES = new Set<SyncOperation["entity"]>(["gym", "gymMachine", "exercise"]);

const TEMP_ID_GLOBAL_PATTERN = /temp_[a-z]+_[a-z0-9_]+/gi;
const TEMP_ID_PATTERN = /temp_[a-z]+_[a-z0-9_]+/i;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const replaceTempIdsInString = (input: string, tempIdMap: TempIdMap): string =>
  input.replace(TEMP_ID_GLOBAL_PATTERN, (match) => tempIdMap.get(match) || match);

const replaceTempIdsDeep = (value: unknown, tempIdMap: TempIdMap): unknown => {
  if (typeof value === "string") {
    return replaceTempIdsInString(value, tempIdMap);
  }

  if (Array.isArray(value)) {
    return value.map((item) => replaceTempIdsDeep(item, tempIdMap));
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        replaceTempIdsDeep(nestedValue, tempIdMap),
      ]),
    );
  }

  return value;
};

const hasUnresolvedTempIds = (value: unknown): boolean => {
  if (typeof value === "string") {
    return TEMP_ID_PATTERN.test(value);
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasUnresolvedTempIds(item));
  }

  if (isPlainObject(value)) {
    return Object.values(value).some((nestedValue) =>
      hasUnresolvedTempIds(nestedValue),
    );
  }

  return false;
};

// Kolejność ma znaczenie tylko dla czytelności — dla każdej operacji "create" co
// najwyżej jedno z tych pól jest obecne w danych (odpowiada temu, co tworzy dana
// operacja: trening / ćwiczenie / seria). Wszystkie mapują się na to samo pole
// `clientId` po stronie backendu, który dedupikuje po (scope, clientId) — dzięki
// temu retry po timeout/utracie odpowiedzi nie tworzy duplikatu.
const INTERNAL_SYNC_FIELDS = ["clientTempId", "clientTempItemId", "clientTempSetId"] as const;

/**
 * Zamienia wewnętrzne pola śledzenia temp-ID (clientTempId / clientTempItemId /
 * clientTempSetId) na pojedyncze pole `clientId` wysyłane do backendu. Backend
 * używa go do deduplikacji operacji create — bez tego retry (np. po timeout, gdy
 * odpowiedź serwera zginęła) tworzyłby duplikat treningu/ćwiczenia/serii.
 * Dla operacji innych niż create (update/delete) pola te i tak nie występują
 * w danych, więc payload wraca bez zmian.
 */
const mapInternalSyncFieldsToClientId = (
  payload: Record<string, unknown>,
): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  let clientId: unknown;

  for (const [key, value] of Object.entries(payload)) {
    if ((INTERNAL_SYNC_FIELDS as readonly string[]).includes(key)) {
      clientId = value;
      continue;
    }
    result[key] = value;
  }

  if (typeof clientId === "string") {
    result.clientId = clientId;
  }

  return result;
};

/**
 * Usuwa wewnętrzne pola śledzenia temp-ID bez zamiany na `clientId`. Używane
 * WYŁĄCZNIE do sprawdzenia hasUnresolvedTempIds: wartość clientTempItemId /
 * clientTempSetId / clientTempId to zawsze temp-ID *tworzonego właśnie* rekordu
 * (nie referencja do cudzego rodzica), więc pasuje do TEMP_ID_PATTERN i fałszywie
 * wyglądałoby na nierozwiązane odwołanie, gdyby zostało w payloadzie pod tym
 * sprawdzeniem — także po przemapowaniu na `clientId` (ta sama wartość string).
 */
const omitInternalSyncFields = (
  payload: Record<string, unknown>,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(payload).filter(
      ([key]) => !(INTERNAL_SYNC_FIELDS as readonly string[]).includes(key),
    ),
  );

const WORKOUT_ENTITIES = new Set<SyncOperation["entity"]>(["workout", "workoutItem", "set"]);
/** Below this a change is as good as new; the server allows two minutes between changes anyway. */
const FRESH_MS = 10_000;
/** The server takes no greater age. */
const YEAR_MS = 366 * 86_400_000;

/**
 * The body as the server gets it. A change of a workout that waited in the queue says how long, so that it does not
 * overwrite a newer one made on another device meanwhile. An age, not a time: this device's clock may be wrong.
 */
const toApiBody = (op: SyncOperation, data: unknown): unknown => {
  if (!isPlainObject(data)) return data;
  const body = mapInternalSyncFieldsToClientId(data);
  const age = Math.min(Math.round(Date.now() - op.timestamp), YEAR_MS);
  return WORKOUT_ENTITIES.has(op.entity) && age >= FRESH_MS ? { ...body, changeAgeMs: age } : body;
};

/**
 * Whether any unsynced workout-related change (the workout itself, a
 * workout item, or a set) is still waiting in the queue. If so, server
 * workout data must NOT be persisted locally — it's older than local state
 * and would overwrite the user's changes.
 *
 * Permanently failed operations (`permanentlyFailed`) are skipped: they'll
 * never be sent automatically, so they would otherwise block data refresh forever.
 *
 * `workoutId` narrows the check to a single workout (used when refreshing
 * one specific workout).
 */
export const hasPendingWorkoutMutationsNow = async (
  workoutId?: string,
): Promise<boolean> => {
  const operations = await localStore.getPendingSyncOperations();
  const mappings = workoutId ? await localStore.getIdMappings() : {};
  return operations.some((operation) => {
    if (operation.permanentlyFailed) return false;
    if (
      operation.entity !== "set" &&
      operation.entity !== "workoutItem" &&
      operation.entity !== "workout"
    ) {
      return false;
    }
    if (!workoutId) return true;
    return concernsWorkout(operation, workoutId, mappings);
  });
};

/** Also for an operation queued under the temp id of a workout the server has numbered meanwhile. */
const concernsWorkout = (operation: SyncOperation, workoutId: string, mappings: Record<string, string>): boolean =>
  operation.endpoint.includes(workoutId) ||
  (!!operation.workoutId && (mappings[operation.workoutId] ?? operation.workoutId) === (mappings[workoutId] ?? workoutId));

/** The server's workouts, with the given local ones in place of the server's copy. */
export const keepLocalWorkouts = <T extends { id: string }>(local: T[], server: T[]): T[] => [
  ...local,
  ...server.filter((workout) => !local.some((kept) => kept.id === workout.id)),
];

/** Whether the active workout stays as on this device: one of the kept workouts is active, or was finished only here. */
export const keepsLocalActive = (local: { id: string }[], serverActiveId: string | null, localActiveId: string | null): boolean =>
  local.some((workout) => workout.id === (serverActiveId ?? localActiveId));

class SyncManager {
  // Changes sendChange() is sending right now: they are in the queue too, but a pass must not send them a second time.
  private beingSent = new Set<string>();
  // Changes sendChange() got an answer to: a pass that read the queue before that must skip its old copy.
  private answered = new Set<string>();
  private lastTimestamp = 0;
  private syncInterval: number | null = null;
  private isSyncing = false;
  private listeners: Set<SyncCallback> = new Set();
  private failureListeners: Set<SyncFailureCallback> = new Set();
  private workoutNotFoundListeners: Set<WorkoutNotFoundCallback> = new Set();
  private isOnline = navigator.onLine;
  private lastFailureSignature = "";
  // A sync pass may start only between start() and stop() - never before the
  // data layer has verified who owns the local cache, and never after logout.
  // shutdown() (logout) also aborts the pass in flight, so it cannot write
  // into a cache being wiped.
  private stopped = true;
  private abortController = new AbortController();
  private currentSync: Promise<void> | null = null;

  constructor() {
    // Listen for online/offline state changes
    window.addEventListener("online", this.handleOnline);
    window.addEventListener("offline", this.handleOffline);
    // iOS Safari often misses "online" events and suspends timers in the
    // background — resync when the app returns to the foreground.
    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  private handleVisibility = () => {
    if (document.visibilityState === "visible") {
      this.isOnline = navigator.onLine;
      this.syncNow();
    }
  };

  private handleOnline = () => {
    this.isOnline = true;
    console.log("[SyncManager] Online - starting sync");
    this.syncNow();
  };

  private handleOffline = () => {
    this.isOnline = false;
    console.log("[SyncManager] Offline - sync paused");
  };

  /**
   * Start automatic synchronization. Resolves when the first pass is over. `sendOnly`: that pass only sends the queue,
   * because the caller fetches the data itself right after it (opening the app used to fetch everything twice, #473).
   */
  async start({ sendOnly = false }: { sendOnly?: boolean } = {}): Promise<void> {
    this.stopped = false;
    if (this.syncInterval) return;

    console.log("[SyncManager] Starting background sync");

    this.syncInterval = window.setInterval(() => {
      this.syncNow();
    }, SYNC_INTERVAL);

    // Sync immediately
    await this.syncNow({ sendOnly });
  }

  /**
   * Stop synchronization: no further pass starts (not from the interval, the
   * online/visibility listeners or queueOperation) until start() is called
   * again. A pass already in flight is left to finish.
   */
  stop() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    this.stopped = true;
    console.log("[SyncManager] Stopped background sync");
  }

  /**
   * Logout: stop, abort the pass in flight and wait until it has finished,
   * i.e. until it is safe to wipe the local stores.
   */
  async shutdown(): Promise<void> {
    this.stop();
    this.abortController.abort();
    await this.currentSync;
    this.abortController = new AbortController();
  }

  /**
   * Add a listener invoked when synchronization completes.
   */
  onSync(callback: SyncCallback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Add a listener for permanently failed operations (MAX_RETRIES exceeded).
   */
  onSyncFailure(callback: SyncFailureCallback): () => void {
    this.failureListeners.add(callback);
    return () => this.failureListeners.delete(callback);
  }

  onWorkoutNotFound(callback: WorkoutNotFoundCallback): () => void {
    this.workoutNotFoundListeners.add(callback);
    return () => this.workoutNotFoundListeners.delete(callback);
  }

  /**
   * Run synchronization now.
   *
   * `retryFailed` (ręczne "Ponów" z banera) zdejmuje flagę trwałej porażki
   * z operacji w kolejce i zeruje licznik prób — bez czekania na kolejny limit.
   */
  async syncNow(options: { retryFailed?: boolean; sendOnly?: boolean } = {}): Promise<void> {
    // navigator.onLine is read live: on iOS the "online" event is frequently
    // missed, which would leave the event-tracked flag stuck on false forever.
    this.isOnline = navigator.onLine;
    // A pass already running: wait for it, so a caller that needs the queue sent (sendQueuedGymMachine) gets it.
    if (this.isSyncing) {
      await this.currentSync;
      return;
    }
    if (this.stopped || !this.isOnline) {
      return;
    }

    this.isSyncing = true;
    this.currentSync = this.runSync(options);
    await this.currentSync;
  }

  private async runSync(options: { retryFailed?: boolean; sendOnly?: boolean }): Promise<void> {
    try {
      if (options.retryFailed) {
        await this.resurrectFailedOperations();
      }

      // 1. Send pending operations
      await this.processPendingOperations();
      if (this.stopped) return;

      // 2. Fetch fresh data from the server
      if (!options.sendOnly) {
        await this.fetchFreshData();

        // 3. Update the last sync timestamp
        await localStore.setLastSync(Date.now());
      }

      // 4. Notify listeners
      this.listeners.forEach((cb) => cb());

      console.log("[SyncManager] Sync completed");
    } catch (error) {
      console.error("[SyncManager] Sync failed:", error);
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Zdejmuje flagę trwałej porażki ze wszystkich operacji w kolejce, żeby
   * ręczne "Ponów" spróbowało ich jeszcze raz od zera.
   */
  private async resurrectFailedOperations(): Promise<void> {
    const operations = await localStore.getPendingSyncOperations();
    await Promise.all(
      operations
        .filter((op) => op.permanentlyFailed)
        .map((op) =>
          localStore.updatePendingSync({
            ...op,
            permanentlyFailed: false,
            retries: 0,
            unresolvedCycles: 0,
          }),
        ),
    );
  }

  /**
   * Oznacza operację jako trwale nieudaną. Operacja ZOSTAJE w IndexedDB —
   * nie kasujemy danych użytkownika; jest tylko pomijana w automatycznym
   * retry i widoczna w banerze, skąd można ją ponowić ręcznie.
   */
  private async markPermanentlyFailed(
    op: SyncOperation,
    reason: string,
  ): Promise<SyncOperation> {
    const failed: SyncOperation = { ...op, permanentlyFailed: true };
    await localStore.updatePendingSync(failed);
    console.warn(
      `[SyncManager] Operation ${op.id} permanently failed (${reason}), kept in queue for manual retry`,
    );
    return failed;
  }

  /**
   * Powiadamia o zbiorze nieudanych operacji tylko wtedy, gdy zmienił się
   * względem poprzedniego przebiegu — dzięki temu odrzucenie banera
   * (`dismissSyncFailures`) nie wraca po każdym cyklu synchronizacji.
   */
  private emitFailures(failures: SyncOperation[]): void {
    const signature = failures
      .map((op) => op.id)
      .sort()
      .join(",");
    if (signature === this.lastFailureSignature) return;
    this.lastFailureSignature = signature;
    this.failureListeners.forEach((cb) => cb(failures));
  }

  /**
   * Process pending offline operations.
   */
  private async processPendingOperations(): Promise<void> {
    const operations = await localStore.getPendingSyncOperations();
    const tempIdMap: TempIdMap = new Map();
    // Reported even when the pass ends early, or the banner would disappear.
    const permanentlyFailed = operations.filter((op) => op.permanentlyFailed);

    if (operations.length === 0) {
      this.emitFailures([]);
      return;
    }

    // Zasiej mapę trwałymi mapowaniami temp->real z poprzednich przebiegów/sesji.
    // Bez tego operacja-dziecko (np. zapis serii) przetworzona w innym przebiegu
    // niż jej rodzic nigdy nie rozwiąże temp-ID i przepadnie po cichu.
    const persistedMappings = await localStore.getIdMappings();
    for (const [tempId, realId] of Object.entries(persistedMappings)) {
      tempIdMap.set(tempId, realId);
    }

    console.log(
      `[SyncManager] Processing ${operations.length} pending operations`,
    );

    // Sort by timestamp
    operations.sort((a, b) => a.timestamp - b.timestamp);

    for (const op of operations) {
      if (this.stopped) break;

      // Trwale nieudana — nie ponawiamy automatycznie, ale nadal raportujemy
      // ją do banera (i trzymamy w IndexedDB) aż do ręcznego "Ponów".
      if (op.permanentlyFailed) continue;

      // Later changes may depend on it: end the pass, sendChange() starts another one when the answer is in.
      if (this.beingSent.has(op.id)) break;
      if (this.answered.has(op.id)) {
        for (const [tempId, realId] of Object.entries(await localStore.getIdMappings())) tempIdMap.set(tempId, realId);
        continue;
      }

      try {
        const resolvedEndpoint = replaceTempIdsInString(op.endpoint, tempIdMap);
        const resolvedData = replaceTempIdsDeep(op.data, tempIdMap);

        // Sprawdzenie nierozwiązanych temp-ID musi pominąć wewnętrzne pola —
        // ich wartość to zawsze temp-ID tworzonego właśnie rekordu (pasuje do
        // wzorca temp_*), nie odwołanie do rodzica czekające na rozwiązanie.
        const dataForUnresolvedCheck = isPlainObject(resolvedData)
          ? omitInternalSyncFields(resolvedData)
          : resolvedData;

        if (
          hasUnresolvedTempIds(resolvedEndpoint) ||
          hasUnresolvedTempIds(dataForUnresolvedCheck)
        ) {
          // Czekamy na mapowanie temp->real od operacji-rodzica, ale nie
          // w nieskończoność — inaczej taka operacja trzymałaby guard
          // `hasPendingWorkoutMutationsNow` i blokowała odświeżanie danych.
          const unresolvedCycles = (op.unresolvedCycles ?? 0) + 1;
          if (unresolvedCycles >= MAX_UNRESOLVED_SYNC_CYCLES) {
            permanentlyFailed.push(
              await this.markPermanentlyFailed(op, "unresolved temp id"),
            );
          } else {
            await localStore.updatePendingSync({ ...op, unresolvedCycles });
          }
          continue;
        }

        const send = (data: unknown) => {
          const apiData = toApiBody(op, data);

          const fetchOptions: RequestInit = {
            method: op.method,
            signal: this.abortController.signal,
          };

          if (apiData) {
            fetchOptions.headers = getAuthHeaders();
            fetchOptions.body = JSON.stringify(apiData);
          }

          return authFetch(`${API_BASE}${resolvedEndpoint}`, fetchOptions);
        };

        let response = await send(resolvedData);

        // A 404 for a workout create means its plan was deleted meanwhile; the
        // workout itself is still valid. Retry once without the plan, and
        // persist that so a later retry does not send the dead plan id again.
        const isWorkoutCreate = op.type === "create" && op.entity === "workout";
        if (
          response.status === 404 &&
          isWorkoutCreate &&
          isPlainObject(resolvedData) &&
          resolvedData.workoutPlanId
        ) {
          const withoutPlan = { ...resolvedData };
          delete withoutPlan.workoutPlanId;
          const storedWithoutPlan = { ...(op.data as Record<string, unknown>) };
          delete storedWithoutPlan.workoutPlanId;
          await localStore.updatePendingSync({ ...op, data: storedWithoutPlan });
          response = await send(withoutPlan);
        }

        if (response.ok) {
          const responseBody = await response
            .clone()
            .json()
            .catch(() => undefined);
          // The connection broke while the answer was coming. Without the new id the changes that refer to this record
          // could never be sent, so keep it: the server recognises a repeated create by its clientId.
          if (responseBody === undefined && op.type === "create" && response.status !== 204) break;
          await this.captureTempIdMappings(
            isPlainObject(resolvedData) ? resolvedData : null,
            responseBody?.data,
            tempIdMap,
          );
          await localStore.removePendingSync(op.id);
          console.log(`[SyncManager] Operation ${op.id} completed`);
        } else if (
          response.status === 404 &&
          op.entity === "workout" &&
          // A rejected create is never dropped: the workout exists only on this
          // device, so the op stays (retried, then kept as permanently failed).
          !isWorkoutCreate
        ) {
          // Cały trening zniknął z serwera — usuń go lokalnie.
          await localStore.removePendingSync(op.id);
          permanentlyFailed.push({
            ...op,
            failureReason: "not_found",
          });
          const workoutId = this.resolveWorkoutIdFromOperation(
            op,
            resolvedEndpoint,
          );
          if (workoutId) {
            this.workoutNotFoundListeners.forEach((cb) => cb(workoutId));
          }
          console.warn(
            `[SyncManager] Workout operation ${op.id} removed due to 404 (workout gone)`,
          );
        } else if (
          response.status === 404 &&
          (op.entity === "workoutItem" || op.entity === "set")
        ) {
          // Pojedynczy element (ćwiczenie w treningu / seria) nie istnieje na
          // serwerze. NIE kasujemy całego treningu — porzucamy tylko tę operację.
          // Pełny refetch (fetchFreshData) pogodzi stan po opróżnieniu kolejki.
          await localStore.removePendingSync(op.id);
          permanentlyFailed.push({
            ...op,
            failureReason: "not_found",
          });
          console.warn(
            `[SyncManager] Item/set operation ${op.id} dropped due to 404 (workout preserved)`,
          );
        } else if (TRANSIENT_STATUSES.has(response.status)) {
          // Gateway/proxy hiccup typical for weak mobile links (502/503/504,
          // 408, 429). The server never processed the request, so it must not
          // eat the retry budget - otherwise a short outage marks the
          // operation permanently failed.
          console.warn(
            `[SyncManager] Transient ${response.status} for operation ${op.id}, will retry`,
          );
          break;
        } else if (response.status >= 500 && Date.now() - (op.retriedAt ?? 0) < RETRY_COUNT_INTERVAL_MS) {
          // Every tap starts a pass: a server that is down for a moment must not use up all the retries at once.
          console.warn(`[SyncManager] ${response.status} for operation ${op.id} again, not counted`);
          break;
        } else if (op.retries < MAX_RETRIES) {
          // Increment the retry counter
          await localStore.updatePendingSync({
            ...op,
            retries: op.retries + 1,
            retriedAt: Date.now(),
          });
          // A server that is down: the changes behind may depend on this one and must not use up their attempts.
          if (response.status >= 500) break;
        } else {
          permanentlyFailed.push(
            await this.markPermanentlyFailed(
              op,
              `server error after ${MAX_RETRIES} retries`,
            ),
          );
        }
      } catch (error) {
        // Aborted by shutdown(): not a failure of the operation.
        if (error instanceof DOMException && error.name === "AbortError") break;
        const isNetworkError = !navigator.onLine || error instanceof TypeError;
        if (isNetworkError) {
          // Do not increment retries — the operation will be retried on the next connection
          console.warn(`[SyncManager] Network error for operation ${op.id}, will retry when online`);
          // Connection is down/very weak — don't burn a timeout on every remaining
          // operation; stop this pass and retry on the next cycle.
          break;
        } else {
          // Unexpected error (e.g. JSON parse) — treated as a server error
          console.error(`[SyncManager] Failed to process operation ${op.id}:`, error);
          if (op.retries < MAX_RETRIES) {
            await localStore.updatePendingSync({ ...op, retries: op.retries + 1 });
          } else {
            permanentlyFailed.push(
              await this.markPermanentlyFailed(op, "unexpected error"),
            );
          }
        }
      }
    }

    this.emitFailures(permanentlyFailed);
  }

  private async captureTempIdMappings(
    resolvedData: Record<string, unknown> | null,
    responseData: unknown,
    tempIdMap: TempIdMap,
  ): Promise<void> {
    if (!resolvedData || !isPlainObject(responseData)) return;

    const newlyCaptured: Record<string, string> = {};
    const capture = (tempId: unknown, realId: unknown) => {
      if (typeof tempId === "string" && typeof realId === "string") {
        tempIdMap.set(tempId, realId);
        if (tempId.startsWith("temp_")) {
          newlyCaptured[tempId] = realId;
        }
      }
    };

    // Workout or exercise creation: clientTempId → response.id
    capture(resolvedData.clientTempId, responseData.id);

    // WorkoutItem creation (addExerciseToWorkout): clientTempItemId → response.id
    capture(resolvedData.clientTempItemId, responseData.id);

    // Set ID mapping — two possible response shapes:
    //   addExerciseToWorkout → WorkoutItem with sets[] (backend creates one default set)
    //   addSet               → WorkoutSet directly (response.id is the set ID)
    if (typeof resolvedData.clientTempSetId === "string") {
      const responseSets = responseData.sets;
      const realSetId =
        Array.isArray(responseSets) && responseSets.length > 0
          ? (responseSets[0] as Record<string, unknown>).id
          : responseData.id;
      capture(resolvedData.clientTempSetId, realSetId);
    }

    // Utrwal mapowania, by przeżyły kolejne przebiegi sync i reload strony.
    if (Object.keys(newlyCaptured).length > 0) {
      await localStore.addIdMappings(newlyCaptured);
    }
  }

  private resolveWorkoutIdFromOperation(
    operation: SyncOperation,
    endpoint: string,
  ): string | null {
    if (operation.workoutId) {
      return operation.workoutId;
    }

    const match = endpoint.match(/^\/api\/workouts\/([^/]+)/);
    if (match?.[1] && match[1] !== "items" && match[1] !== "sets") {
      return match[1];
    }

    return null;
  }

  /**
   * Fetch fresh data from the server.
   */
  private async fetchFreshData(): Promise<void> {
    try {
      const hasPendingWorkoutMutations = await hasPendingWorkoutMutationsNow();
      // Snapshot lokalnych zmian treningów SPRZED wysłania GET-ów — po ich
      // powrocie sprawdzamy ponownie (patrz niżej), bo przy słabym łączu
      // użytkownik może zdążyć np. zakończyć trening w trakcie zapytania.
      const workoutEpochBefore = localStore.getWorkoutWriteEpoch();

      // Fetch all data in parallel
      const get = (path: string) =>
        authFetch(`${API_BASE}${path}`, {
          signal: this.abortController.signal,
        }).catch(() => null);
      const planEpochBefore = localStore.getPlanWriteEpoch();
      const [workoutsData, exercisesRes, activeRes, statsRes, overviewRes, plansRes] =
        await Promise.all([
          hasPendingWorkoutMutations ? null : refreshedWorkouts(this.abortController.signal),
          get("/api/exercises"),
          hasPendingWorkoutMutations ? null : get("/api/workouts/active"),
          get("/api/workouts/stats/all"),
          get("/api/workouts/stats/overview"),
          // The user's own: changed in the app or by a coach. The ready ones come with the full fetch at the start.
          get("/api/plans?tab=mine"),
        ]);
      if (this.stopped) return;

      // Dane treningów z serwera są przestarzałe, jeśli w trakcie zapytania
      // pojawiła się lokalna zmiana treningu albo nowa operacja w kolejce.
      // Nadpisanie ich w takiej sytuacji cofnęłoby zmianę użytkownika
      // (np. zakończony trening wracałby do DRAFT).
      const activeData = activeRes?.ok ? await activeRes.json() : null;
      // Workouts with a change the server refused are newer on this device - a
      // refresh must keep them (and what they say about the active one).
      const localOnlyWorkouts = await localStore.getWorkoutsWithFailedChanges();
      const localActiveId = localOnlyWorkouts.length > 0 ? await localStore.getActiveWorkoutId() : null;
      const hasPending = await hasPendingWorkoutMutationsNow();
      // Last, with no await before the writes: a set added while the answers were being read must not be lost (#507).
      const workoutDataIsStale = hasPending || localStore.workoutsChangedSince(workoutEpochBefore);

      if (!workoutDataIsStale) {
        const writes: Promise<void>[] = [];
        if (workoutsData) {
          writes.push(localStore.replaceWorkouts(keepLocalWorkouts(localOnlyWorkouts, workoutsData), asStored));
        }
        if (activeData) {
          const serverActiveId = activeData.data?.activeWorkoutId || null;
          if (!keepsLocalActive(localOnlyWorkouts, serverActiveId, localActiveId)) {
            writes.push(localStore.setActiveWorkoutId(serverActiveId));
          }
        }
        await Promise.all(writes);
      }

      // Persist exercises
      if (exercisesRes?.ok) {
        const data = await exercisesRes.json();
        if (data.data) {
          await localStore.replaceAll("exercises", data.data);
        }
      }

      // Persist stats
      if (statsRes?.ok) {
        const data = await statsRes.json();
        if (data.data) {
          await localStore.replaceAll("stats", data.data);
        }
      }

      if (overviewRes?.ok) {
        const data = await overviewRes.json();
        await localStore.setMetadata("statsOverview", data.data || null);
      }

      const userId = plansRes?.ok ? await localStore.getMetadata<string>("ownerUserId") : null;
      if (plansRes?.ok && userId) {
        const { data: mine } = (await plansRes.json()) as { data?: WorkoutPlan[] };
        const others = (await localStore.getAll<WorkoutPlan>("plans")).filter((p) => p.creatorUserId !== userId);
        if (mine && localStore.getPlanWriteEpoch() === planEpochBefore) {
          await localStore.replaceAll("plans", [...mine, ...others]);
        }
      }
    } catch (error) {
      console.error("[SyncManager] Failed to fetch fresh data:", error);
    }
  }

  /**
   * Queue an operation for synchronization (used in offline mode).
   */
  async queueOperation(
    operation: Omit<SyncOperation, "id" | "timestamp" | "retries">,
  ): Promise<string> {
    const { timestamp } = this.toOperation(operation);
    const id = await localStore.addPendingSync({ ...operation, timestamp, retries: 0 });
    this.sendQueue();
    return id;
  }

  /** Queues several operations in order, then sends them in one pass: all are stored before the first is sent. */
  async queueOperations(operations: QueuedChange[], local: LocalChange = {}): Promise<void> {
    await localStore.saveChange(operations.map((operation) => this.toOperation(operation)), local);
    this.sendQueue();
  }

  /**
   * Every change of a workout goes through here (ADR 124): it is saved on the device, together with its place in the
   * queue, BEFORE anything is sent, and leaves the queue only after our API answered. So the app may be killed, the
   * connection may break or the server may be down at any moment.
   *
   * Returns the server's answer, or null when the change waits in the queue. Throws only when it could be neither
   * saved nor sent.
   */
  async sendChange(change: QueuedChange, local: LocalChange = {}): Promise<ServerAnswer | null> {
    const op = this.toOperation(change);
    let answer: ServerAnswer | null = null;
    this.beingSent.add(op.id);
    try {
      let notSaved: unknown = null;
      try {
        await localStore.saveChange([op], local);
      } catch (error) {
        // Storage full or blocked: sending it now is the only way left to keep it.
        console.error("[SyncManager] Failed to save a change on the device:", error);
        notSaved = error ?? new Error("IndexedDB write failed");
      }
      if (notSaved || (await this.canSendNow(op))) answer = await this.sendOnce(op);
      if (answer) {
        this.answered.add(op.id);
        if (!notSaved) await localStore.removePendingSync(op.id);
      } else if (notSaved) {
        throw notSaved;
      }
      return answer;
    } finally {
      this.beingSent.delete(op.id);
      // This change, or the ones made while it was being sent.
      void localStore
        .getPendingSyncOperations()
        .then((left) => {
          if (left.some((other) => !other.permanentlyFailed)) this.sendQueue();
        })
        .catch(() => {});
    }
  }

  /** Not when it is offline, refers to a record the server has not numbered yet, or an earlier change still waits. */
  private async canSendNow(op: SyncOperation): Promise<boolean> {
    if (!navigator.onLine) return false;
    if (hasUnresolvedTempIds(op.endpoint)) return false;
    if (isPlainObject(op.data) && hasUnresolvedTempIds(omitInternalSyncFields(op.data))) return false;
    const mappings = await localStore.getIdMappings();
    return !(await localStore.getPendingSyncOperations()).some(
      (other) =>
        !other.permanentlyFailed &&
        other.timestamp < op.timestamp &&
        (REFERENCED_ENTITIES.has(other.entity) || (!!op.workoutId && concernsWorkout(other, op.workoutId, mappings))),
    );
  }

  /** One request; null when there is no final answer of our API and the change has to stay in the queue. */
  private async sendOnce(op: SyncOperation): Promise<ServerAnswer | null> {
    try {
      const response = await authFetch(`${API_BASE}${op.endpoint}`, {
        method: op.method,
        ...(op.data ? { headers: getAuthHeaders(), body: JSON.stringify(toApiBody(op, op.data)) } : {}),
      });
      if (response.status >= 500 || TRANSIENT_STATUSES.has(response.status)) return null;
      // A refused set is never dropped: the queue retries it and then shows it in the banner.
      if (op.entity === "set" && !response.ok && response.status !== 404) return null;
      const body = response.status === 204 ? null : await response.json().catch(() => undefined);
      if (response.ok && body === undefined) return null;
      if (response.ok) await this.captureTempIdMappings(isPlainObject(op.data) ? op.data : null, body?.data, new Map());
      return { ok: response.ok, status: response.status, body };
    } catch (error) {
      console.warn(`[SyncManager] Operation ${op.id} not answered, stays in the queue:`, error);
      return null;
    }
  }

  /** Timestamps give the order of the queue, so no two may be equal. */
  private toOperation(change: QueuedChange): SyncOperation {
    this.lastTimestamp = Math.max(Date.now(), this.lastTimestamp + 1);
    return {
      ...change,
      id: `sync_${this.lastTimestamp}_${Math.random().toString(36).slice(2, 11)}`,
      timestamp: this.lastTimestamp,
      retries: 0,
    };
  }

  /** Sends the queue in the background; a pass already running may have read it too early, so one more follows it. */
  private sendQueue(): void {
    if (!navigator.onLine) return;
    const running = this.isSyncing;
    void this.syncNow().then(() => (running ? this.syncNow() : undefined));
  }

  /**
   * Check whether we are online.
   */
  getIsOnline(): boolean {
    return navigator.onLine;
  }
}

// Singleton instance
export const syncManager = new SyncManager();

export default syncManager;
