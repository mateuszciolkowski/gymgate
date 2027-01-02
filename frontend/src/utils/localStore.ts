import { DB_NAME } from "./viewAs";

/**
 * LocalStore - IndexedDB based offline-first storage
 * Enables offline work and fast application performance.
 */

const DB_VERSION = 4;

interface StoreConfig {
  exercises: { key: string; data: unknown };
  workouts: { key: string; data: unknown };
  activeWorkout: { key: string; data: unknown };
  stats: { key: string; data: unknown };
  plans: { key: string; data: unknown };
  gyms: { key: string; data: unknown };
  gymMachines: { key: string; data: unknown };
  pendingSync: { key: string; data: SyncOperation };
  metadata: { key: string; data: { lastSync?: number; value?: unknown } };
}

export interface SyncOperation {
  id: string;
  type: "create" | "update" | "delete";
  entity: "workout" | "exercise" | "set" | "workoutItem" | "plan" | "gym" | "gymMachine";
  workoutId?: string;
  endpoint: string;
  method: string;
  data?: unknown;
  failureReason?: "not_found";
  timestamp: number;
  retries: number;
  /** When the last retry was counted. */
  retriedAt?: number;
  /**
   * Operacja wyczerpała limit prób (albo od zbyt wielu cykli czeka na
   * nierozwiązane temp-ID). NIE jest kasowana z IndexedDB — pomijamy ją tylko
   * w automatycznym retry, pokazujemy w banerze i użytkownik może ponowić
   * ręcznie. Dane treningu nie giną nawet po restarcie aplikacji.
   */
  permanentlyFailed?: boolean;
  /** Ile cykli synchronizacji operacja przeczekała z nierozwiązanym temp-ID. */
  unresolvedCycles?: number;
}

/** What a change does to the device's own copy; saved together with its queued operation. */
export interface LocalChange {
  workout?: { id: string } | null;
  removeWorkoutId?: string;
  /** undefined leaves the pointer as it is. */
  activeWorkoutId?: string | null;
}

const ALL_STORES: Array<keyof StoreConfig> = [
  "exercises",
  "workouts",
  "activeWorkout",
  "stats",
  "plans",
  "gyms",
  "gymMachines",
  "pendingSync",
  "metadata",
];

let db: IDBDatabase | null = null;

// Counter of local (optimistic) writes to a single workout.
// A server refresh takes a snapshot before firing off its GETs and compares
// it after they return — if the user changed something locally in the
// meantime (e.g. completed the workout on a flaky connection), the stale
// server response does NOT overwrite that change. Bulk writes (putMany/clear)
// come from refreshes themselves, so they don't bump the counter.
let workoutWriteEpoch = 0;

// Same for plans: a list read before a plan was saved here must not replace it.
let planWriteEpoch = 0;

// Workout changes on their way to the server right now. A read answered in the meantime does not know them yet, and
// they are neither in the queue nor a new local write, so a just added set disappeared until the next sync (#507).
let workoutRequestsInFlight = 0;

/** Marks a workout change as being sent; call the returned function when the request is over, however it ended. */
export const trackWorkoutRequest = (): (() => void) => {
  workoutRequestsInFlight++;
  return () => {
    workoutRequestsInFlight--;
    // A read that started while the change was on its way may return after it.
    workoutWriteEpoch++;
  };
};

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) {
      resolve(db);
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB open blocked"));

    request.onsuccess = () => {
      const opened = request.result;
      // iOS can close the connection while the app is in the background, and a
      // newer tab/version may request an upgrade - drop the cached handle so the
      // next call reopens instead of failing with InvalidStateError forever.
      opened.onclose = () => {
        if (db === opened) db = null;
      };
      opened.onversionchange = () => {
        opened.close();
        if (db === opened) db = null;
      };
      db = opened;
      resolve(opened);
    };

    request.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;

      // Store for exercises
      if (!database.objectStoreNames.contains("exercises")) {
        database.createObjectStore("exercises", { keyPath: "id" });
      }

      // Store for workouts
      if (!database.objectStoreNames.contains("workouts")) {
        database.createObjectStore("workouts", { keyPath: "id" });
      }

      // Store for the active workout
      if (!database.objectStoreNames.contains("activeWorkout")) {
        database.createObjectStore("activeWorkout", { keyPath: "key" });
      }

      // Store for stats
      if (!database.objectStoreNames.contains("stats")) {
        database.createObjectStore("stats", { keyPath: "id" });
      }

      // Store for workout plans
      if (!database.objectStoreNames.contains("plans")) {
        database.createObjectStore("plans", { keyPath: "id" });
      }

      // Store for gyms (#249)
      if (!database.objectStoreNames.contains("gyms")) {
        database.createObjectStore("gyms", { keyPath: "id" });
      }

      // Store for the user's gym machines (#304)
      if (!database.objectStoreNames.contains("gymMachines")) {
        database.createObjectStore("gymMachines", { keyPath: "id" });
      }

      // Store for pending sync operations
      if (!database.objectStoreNames.contains("pendingSync")) {
        const store = database.createObjectStore("pendingSync", {
          keyPath: "id",
        });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }

      // Store for metadata (last sync timestamp, etc.)
      if (!database.objectStoreNames.contains("metadata")) {
        database.createObjectStore("metadata", { keyPath: "key" });
      }
    };
  });
};

// Starts a transaction, transparently reopening the DB once if the cached
// connection was closed by the browser.
const openTx = async (
  storeName: keyof StoreConfig | Array<keyof StoreConfig>,
  mode: IDBTransactionMode,
  options?: IDBTransactionOptions,
): Promise<IDBTransaction> => {
  try {
    return (await openDB()).transaction(storeName, mode, options);
  } catch (error) {
    if (error instanceof DOMException && error.name === "InvalidStateError") {
      db = null;
      return (await openDB()).transaction(storeName, mode, options);
    }
    throw error;
  }
};

/** A workout changed here is no longer the server's copy, so the next refresh downloads it whatever it looks like (ADR 150). */
const changedHere = <T>(workout: T): T => {
  const copy = { ...workout } as T & { serverVersion?: string };
  delete copy.serverVersion;
  return copy;
};

// Generic CRUD operations
export const localStore = {
  async get<T>(storeName: keyof StoreConfig, key: string): Promise<T | null> {
    const transaction = await openTx(storeName, "readonly");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || null);
    });
  },

  async getAll<T>(storeName: keyof StoreConfig): Promise<T[]> {
    const transaction = await openTx(storeName, "readonly");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result || []);
    });
  },

  /** Numer wersji lokalnych zmian treningów — patrz `workoutWriteEpoch`. */
  getWorkoutWriteEpoch(): number {
    return workoutWriteEpoch;
  },

  /** Whether server workouts read since `epochBefore` may lack a local change: written meanwhile or still being sent. */
  workoutsChangedSince(epochBefore: number): boolean {
    return workoutRequestsInFlight > 0 || workoutWriteEpoch !== epochBefore;
  },

  getPlanWriteEpoch(): number {
    return planWriteEpoch;
  },

  async put<T extends { id?: string }>(
    storeName: keyof StoreConfig,
    data: T,
  ): Promise<void> {
    if (storeName === "workouts" || storeName === "activeWorkout") {
      workoutWriteEpoch++;
    }
    if (storeName === "plans") planWriteEpoch++;
    const transaction = await openTx(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      const request = store.put(storeName === "workouts" ? changedHere(data) : data);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  },

  /**
   * Saves a change of a workout and the operations that send it in ONE transaction, flushed to the disk before it
   * resolves: whenever the app is killed, either both are there or neither (ADR 124).
   */
  async saveChange(operations: SyncOperation[], local: LocalChange = {}): Promise<void> {
    workoutWriteEpoch++;
    const transaction = await openTx(["workouts", "activeWorkout", "pendingSync"], "readwrite", { durability: "strict" });
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
      for (const operation of operations) transaction.objectStore("pendingSync").put(operation);
      if (local.removeWorkoutId) transaction.objectStore("workouts").delete(local.removeWorkoutId);
      if (local.workout) transaction.objectStore("workouts").put(changedHere(local.workout));
      if (local.activeWorkoutId !== undefined) {
        transaction.objectStore("activeWorkout").put({ key: "current", workoutId: local.activeWorkoutId });
      }
    });
  },

  async putMany<T extends { id?: string }>(
    storeName: keyof StoreConfig,
    items: T[],
  ): Promise<void> {
    const transaction = await openTx(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      items.forEach((item) => {
        store.put(item);
      });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  },

  /**
   * Replaces the whole store in ONE transaction. A separate clear() + putMany()
   * could be interrupted (iOS kills the PWA, tab discarded) between the two
   * steps and leave the offline cache empty.
   */
  async replaceAll<T extends { id?: string }>(
    storeName: keyof StoreConfig,
    items: T[],
  ): Promise<void> {
    const transaction = await openTx(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      store.clear();
      items.forEach((item) => store.put(item));

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  },

  /**
   * `replaceAll` of the workouts that writes only what differs: the whole history took half a second on a slow phone, on
   * every refresh. A row not in `asStored` is written, a row missing from `items` is deleted.
   */
  async replaceWorkouts<T extends { id: string }>(items: T[], asStored: { has(row: T): boolean }): Promise<void> {
    const transaction = await openTx("workouts", "readwrite");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore("workouts");
      const keys = store.getAllKeys();
      keys.onsuccess = () => {
        const kept = new Set<IDBValidKey>(items.map((item) => item.id));
        const stored = new Set(keys.result);
        for (const key of keys.result) if (!kept.has(key)) store.delete(key);
        for (const item of items) if (!stored.has(item.id) || !asStored.has(item)) store.put(item);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  },

  async delete(storeName: keyof StoreConfig, key: string): Promise<void> {
    if (storeName === "workouts" || storeName === "activeWorkout") {
      workoutWriteEpoch++;
    }
    if (storeName === "plans") planWriteEpoch++;
    const transaction = await openTx(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  },

  async clear(storeName: keyof StoreConfig): Promise<void> {
    const transaction = await openTx(storeName, "readwrite");
    return new Promise((resolve, reject) => {
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  },

  /**
   * Wipes every store (data, offline queue, metadata incl. id mappings).
   * Used when the cache belongs to another account and on logout.
   */
  async clearAll(): Promise<void> {
    await Promise.all(ALL_STORES.map((storeName) => this.clear(storeName)));
  },

  /**
   * Workouts with a change the server refused for good (kept in the queue for "Ponów"). The server does not know that
   * change, so its copy must not replace the one on this device. A workout the server has numbered meanwhile is
   * returned under the server's id.
   */
  async getWorkoutsWithFailedChanges<T extends { id: string }>(): Promise<T[]> {
    const failed = (await this.getPendingSyncOperations()).filter((op) => op.permanentlyFailed);
    if (failed.length === 0) return [];
    const mappings = await this.getIdMappings();
    const realId = (id: string) => mappings[id] ?? id;
    const ids = new Set(
      failed
        .map((op) =>
          op.entity === "workout" && op.type === "create"
            ? (op.data as { clientTempId?: string } | undefined)?.clientTempId
            : op.workoutId,
        )
        .flatMap((id) => (id ? [realId(id)] : [])),
    );
    return (await this.getAll<T>("workouts"))
      .filter((workout) => ids.has(realId(workout.id)))
      .map((workout) => ({ ...workout, id: realId(workout.id) }));
  },

  // Pending sync operations
  async addPendingSync(operation: Omit<SyncOperation, "id">): Promise<string> {
    const id = `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullOperation: SyncOperation = { ...operation, id };
    await this.put("pendingSync", fullOperation as unknown as { id: string });
    return id;
  },

  async updatePendingSync(operation: SyncOperation): Promise<void> {
    await this.put("pendingSync", operation as unknown as { id: string });
  },

  async getPendingSyncOperations(): Promise<SyncOperation[]> {
    return this.getAll<SyncOperation>("pendingSync");
  },

  async removePendingSync(id: string): Promise<void> {
    await this.delete("pendingSync", id);
  },

  // Metadata operations
  async getLastSync(): Promise<number> {
    const meta = await this.get<{ key: string; lastSync: number }>(
      "metadata",
      "sync",
    );
    return meta?.lastSync || 0;
  },

  async setLastSync(timestamp: number): Promise<void> {
    await this.put("metadata", {
      key: "sync",
      lastSync: timestamp,
    } as unknown as { id: string });
  },

  async getMetadata<T>(key: string): Promise<T | null> {
    const meta = await this.get<{ key: string; value: T }>("metadata", key);
    return meta?.value ?? null;
  },

  async setMetadata<T>(key: string, value: T): Promise<void> {
    await this.put("metadata", {
      key,
      value,
    } as unknown as { id: string });
  },

  // Trwałe mapowanie tymczasowych ID (temp_*) na prawdziwe ID z serwera.
  // Musi przeżyć przeładowanie strony i kolejne przebiegi synchronizacji,
  // inaczej operacje-dzieci (np. zapis serii) odwołujące się do temp-ID
  // rodzica nigdy się nie rozwiążą i dane przepadają po cichu.
  async getIdMappings(): Promise<Record<string, string>> {
    return (await this.getMetadata<Record<string, string>>("idMappings")) ?? {};
  },

  async addIdMappings(entries: Record<string, string>): Promise<void> {
    const keys = Object.keys(entries);
    if (keys.length === 0) return;
    const current = await this.getIdMappings();
    await this.setMetadata("idMappings", { ...current, ...entries });
  },

  // Active workout helper
  async getActiveWorkoutId(): Promise<string | null> {
    const data = await this.get<{ key: string; workoutId: string | null }>(
      "activeWorkout",
      "current",
    );
    return data?.workoutId || null;
  },

  async setActiveWorkoutId(workoutId: string | null): Promise<void> {
    await this.put("activeWorkout", {
      key: "current",
      workoutId,
    } as unknown as { id: string });
  },
};

/**
 * Ask the browser not to evict IndexedDB under storage pressure (Safari also
 * purges script-writable storage of sites unused for 7 days). Best effort.
 */
export const requestPersistentStorage = async (): Promise<void> => {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // not supported / denied - nothing to do
  }
};

export default localStore;
