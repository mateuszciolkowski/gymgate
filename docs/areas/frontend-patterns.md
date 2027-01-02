---
paths: [frontend/src/**]
owner: @mateuszciolkowski
---

# Frontend (PWA): store, optimistic updates, offline

## How it works

Stack: React 19 · Vite 7 · TypeScript · Tailwind CSS 4 · Context API (no Redux/Zustand) · IndexedDB for offline · `@dnd-kit` for drag-and-drop · Vitest (unit) + Playwright (e2e). Path alias `@/` → `src/`.

- **Single global store.** `DataContext` holds `workouts[]`, `exercises[]`, `stats[]`, `plans[]`, `activeWorkoutId`. Nothing else is global. `stats[]` contains `ExerciseUserStats` per exercise; `lastWeight` and `lastReps` come from the last completed workout for that exercise.
- **Optimistic update.** Every change of a workout goes through `sendChange` (ADR 124): (1) update the UI, (2) save the workout and its `pendingSync` entry in one transaction, (3) call the API, (4) remove the entry only after our API answered. No connection, a foreign page or a 5xx leaves it in the queue; a refusal (4xx) rolls back, except for sets, which stay. Never call `authFetch` for a workout write directly.
- **A new workout opens at once.** `createWorkout` shows it with a temp id and sends it in the background; changes made meanwhile wait in the queue for the server's id. When the server refuses because the plan is gone, an empty workout goes away with a message, and one with exercises stays and is sent again without the plan. The stats after finishing a workout refresh in the background too.
- **Temp IDs.** Offline-created entities get a `temp_*` id; `idMappingRef` / `SyncManager` remap them to real server IDs after a successful response.
- **Refs mirror state.** Action callbacks read from `*Ref.current` (not state) to stay dependency-free and read values synchronously.
- **SPA router without a library.** `useNavigation` + `useState<Screen>` (screens: trainings, workout-detail, exercises, add/edit-exercise, stats, stats-exercise-detail, menu).
- **Filters of a tab use `useKeptState`, not `useState`.** Opening a sub-screen unmounts the tab screen, so plain state is gone after "Wróć". The values live in `AuthenticatedApp` until logout; the native app keeps its tabs mounted and needs nothing.
- **A tap that starts a smooth scroll ignores `onScroll` until the target.** The first scroll events still report the old page; writing them back to state made the exercise tabs flicker (`StatsExerciseDetailScreen`).

Add-exercise-to-workout flow:

1. The UI calls `addExerciseToWorkout(workoutId, exerciseId)` from DataContext.
2. Optimistic update: a `WorkoutItem` with a temp ID and empty `sets: []`.
3. `WorkoutItemCard` auto-opens a `draftSet` pre-filled with `ExerciseUserStats.lastWeight/lastReps`; no set is persisted until the user confirms.
4. `POST /api/workouts/:workoutId/exercises`; the backend returns the item with empty `sets: []` (no default set).
5. The temp item ID is remapped to the real ID from the response.

Workout plans:

- Two tabs: `mine` (own) and `builtin` (`creatorUserId=null`). Other users' plans never show, even public ones (ADR 055).
- Creating a workout from a plan: the user selects a plan in `WorkoutFormModal`; the list shows only own plans, favorites first; built-in plans are templates the user copies first (ADR 058). `workoutPlanId` goes in the `POST /api/workouts` body. The client then adds every exercise of the plan (`startFromPlan.ts`, one queued request each, ADR 076); `workoutPlanId` is a live reference, not a snapshot.
- Plan suggestion in `WorkoutDetailScreen` (DRAFT only): `nextFromPlan` is computed on the frontend from `DataContext.plans`, with no extra API call: `plan.items.sort(orderInPlan).filter(!added && !skipped).first()`. UI: the "Kolejne z planu" banner, only when a plan exercise is missing from the workout; `⏭` calls `skipPlanExercise(workoutId, exerciseId)`. The manual `ExerciseSelectionModal` works in parallel.
- `skipPlanExercise` is optimistic: it updates `workout.skippedPlanExerciseIds` locally + IndexedDB, then `POST /api/workouts/:id/skip-plan-exercise`, and rolls back when the API refuses it.

## Fragile spots

- `authFetch` uses `cache: "no-cache"` (#473): the server is always asked, but an unchanged answer (304) is not downloaded again. `no-store` would download everything every 2 minutes.
- A new outside address (map, images, API) must be added to the `Content-Security-Policy-Report-Only` header in `frontend/vercel.json` (#484); violations show in the browser console.
- A screen that is not on the way to a workout is exported from its feature's `index.ts` through `lazyScreen` (`src/utils/lazyScreen.tsx`, #477), so it is a file of its own. Import it from the feature, never from its component file, or it returns to the start bundle.
- **Plan CRUD is online-only:** `createPlan`, `updatePlan`, `deletePlan`, `duplicatePlan` throw immediately offline. `skipPlanExercise` and the plan suggestion work fully offline.
- **Known lint debt:** the React Compiler rules (`react-hooks/set-state-in-effect`, `refs`, `purity`, `immutability`, `preserve-manual-memoization`) are set to `warn` in `eslint.config.js` because existing code (setState in effects, refs mirrored during render) trips them. CI fails on lint errors only.
- Add new global state only inside `contexts/data`; keep feature UI in `features/`, shared UI in `components/`.
- **Exception: gyms.** `utils/gyms.ts` keeps its own small store (IndexedDB `gyms` + an `EventTarget` read by `useGyms()`), outside `DataContext`. Gyms are a read-mostly public catalogue (~1.6k rows) used only by the gym pickers, which also render outside `DataContext` consumers; putting it in the context would re-render every data consumer on a catalogue refresh. `useDataStore` refreshes it (`refreshGymsIfStale`: on start, then at most once per 12 h; ADR 018). Do not copy this for user data: workouts, exercises, plans and stats stay in `DataContext`.
- **A refresh that changed nothing costs nothing.** It runs every 2 minutes. `localStore.replaceWorkouts` writes only the workouts the answer changed, and the state goes through `keepUnchanged`: the same objects, and the same list when nothing differs, so no screen counts its statistics again. New server lists in `useDataSync` / `useDataStore` need it too. Calculations over the history take the one exercise first (`workoutSummary.ts`, `machineRatio.ts`), and the history list draws 60 workouts at a time.
- **Exception: gym machines (#304, ADR 035).** `utils/gymMachines.ts` follows the gyms store (IndexedDB `gymMachines` + an `EventTarget` read by `useGymMachines()`) although machines are private user data: they hang off the gyms catalogue, are a handful of rows per user and are read by the stats screens outside the workout flow. The price is that the store carries its own refresh (`useDataStore` on start, and a short wait in `addExerciseToWorkout` on a fresh device) and its own queue ordering (`sendQueuedGymMachine` before an item links a machine). This is the last such exception: the next per-user entity goes into `DataContext`.
- **PWA updates are manual ("prompt").** The browser looks for a new service worker only on a full page load, and an installed PWA resumed from the background (iOS) never reloads, so `utils/pwaUpdate.ts` calls `registration.update()` when the page becomes visible again and every 30 min while visible (skipped offline). A new version is only activated by "Odśwież" in `UpdateBanner` or "Zainstaluj nową wersję" in Ustawienia → Synchronizacja; never reload by itself (it would interrupt a workout). `applyPwaUpdate` reloads the page itself once the new worker is active: the library reloads only a page that a worker already controlled when it loaded, so after a first visit or a hard reload the button did nothing.
- User-facing strings are Polish (UI text, `alert()`, user-facing errors); comments and identifiers are English. Do not translate.
- The native app has the same logic in `mobile/src/domain/`: see `docs/areas/two-clients.md`.

## Where to look

```
frontend/src/
  main.tsx / App.tsx        – bootstrap + top-level providers
  contexts/
    AuthContext.tsx         – login/register/logout, JWT token in localStorage, offline fallback
    data/                   – the only global data store, split into domain hooks:
      DataContext.tsx           – provider composing the hooks below
      useDataStore.ts           – state, refs, shared helpers (temp IDs, sync queue, stats cache)
      useDataSync.ts            – bootstrap from IndexedDB + SyncManager lifecycle
      useWorkoutActions.ts      – workout mutations
      useWorkoutItemActions.ts  – workout item / set mutations
      useExerciseActions.ts     – exercise mutations
      usePlanActions.ts         – plan mutations (online-only)
      hooks.ts                  – useData + selector hooks (useWorkoutData, ...)
      types.ts                  – DataContextType, WorkoutNotFoundError
  features/                 – feature-driven UI, each with components/ + barrel index.ts
    auth/ workouts/ exercises/ plans/ stats/ menu/
  components/               – shared UI only: ui/ icons/ layouts/ navigation/ app/
  hooks/                    – useNavigation (custom SPA router), useTheme
  utils/
    localStore.ts           – IndexedDB wrapper (stores: workouts, exercises, stats, plans, activeWorkout, pendingSync, metadata)
    syncManager.ts          – background sync (every 2 min; the first pass only sends the queue, `useDataSync` then fetches once) + offline operation queue + retry (max 3)
    auth.ts                 – authFetch (auto 401 handling) + getAuthHeaders
    workoutTimer.ts         – workout duration helper (has unit tests)
  config/api.ts             – API_BASE (single source; VITE_API_URL, default http://localhost:3000)
  types/                    – domain types (workout.ts, exercise.ts, ...)
  constants/                – muscleGroups, etc.
```

Commands (in `frontend/`):

```bash
npm run dev          # Vite dev server, port 5173
npm run typecheck    # tsc -b
npm run build        # tsc -b && vite build
npm run lint         # eslint
npm test             # vitest run
npm run test:layout  # window and computer layout in a real browser, needs the local stack
```

- Offline architecture: `frontend/docs/OFFLINE.md` and `docs/modules/offline-sync.md`.
- System architecture: `docs/ARCHITECTURE.md`. Deployment: Vercel (`frontend/vercel.json`).

---

<!-- PL -->

# Frontend (PWA): store, optymistyczne aktualizacje, offline

## Jak to działa

Stack: React 19 · Vite 7 · TypeScript · Tailwind CSS 4 · Context API (bez Redux/Zustand) · IndexedDB do pracy offline · `@dnd-kit` do drag-and-drop · Vitest (testy jednostkowe) + Playwright (e2e). Alias ścieżek `@/` → `src/`.

- **Jeden globalny store.** `DataContext` przechowuje `workouts[]`, `exercises[]`, `stats[]`, `plans[]`, `activeWorkoutId`. Nic poza tym nie jest globalne. `stats[]` zawiera `ExerciseUserStats` dla każdego ćwiczenia; `lastWeight` i `lastReps` pochodzą z ostatniego ukończonego treningu z tym ćwiczeniem.
- **Optymistyczna aktualizacja.** Każda zmiana treningu idzie przez `sendChange` (ADR 124): (1) aktualizuje UI, (2) zapisuje trening i wpis w `pendingSync` w jednej transakcji, (3) wywołuje API, (4) usuwa wpis dopiero po odpowiedzi naszego API. Brak połączenia, obca strona albo 5xx zostawiają go w kolejce; odmowa (4xx) wycofuje zmianę, poza seriami, które zostają. Nigdy nie wołaj `authFetch` wprost do zapisu treningu.
- **Nowy trening otwiera się od razu.** `createWorkout` pokazuje trening z tymczasowym id i wysyła go w tle; zmiany z tego czasu czekają w kolejce na id z serwera. Gdy serwer odmówi, bo planu już nie ma, pusty trening znika z komunikatem, a trening z ćwiczeniami zostaje i idzie jeszcze raz bez planu. Statystyki po zakończeniu treningu też odświeżają się w tle.
- **Tymczasowe ID.** Encje utworzone offline dostają id `temp_*`; `idMappingRef` / `SyncManager` mapują je na prawdziwe ID z serwera po udanej odpowiedzi.
- **Refy odzwierciedlają stan.** Callbacki akcji czytają z `*Ref.current` (nie ze stanu), żeby nie mieć zależności i odczytywać wartości synchronicznie.
- **Router SPA bez biblioteki.** `useNavigation` + `useState<Screen>` (ekrany: trainings, workout-detail, exercises, add/edit-exercise, stats, stats-exercise-detail, menu).
- **Filtry zakładki używają `useKeptState`, a nie `useState`.** Otwarcie podrzędnego ekranu odmontowuje ekran zakładki, więc zwykły stan znika po „Wróć”. Wartości żyją w `AuthenticatedApp` do wylogowania; apka natywna trzyma zakładki zamontowane i nic takiego nie potrzebuje.
- **Stuknięcie, które uruchamia płynne przewijanie, pomija `onScroll` aż do celu.** Pierwsze zdarzenia przewijania podają jeszcze starą stronę; zapisywanie ich do stanu powodowało miganie zakładek ćwiczenia (`StatsExerciseDetailScreen`).

Przepływ dodawania ćwiczenia do treningu:

1. UI wywołuje `addExerciseToWorkout(workoutId, exerciseId)` z DataContext.
2. Optymistyczna aktualizacja: `WorkoutItem` z tymczasowym ID i pustym `sets: []`.
3. `WorkoutItemCard` automatycznie otwiera `draftSet` wstępnie wypełniony wartościami `ExerciseUserStats.lastWeight/lastReps`; żadna seria nie jest zapisywana, dopóki użytkownik jej nie potwierdzi.
4. `POST /api/workouts/:workoutId/exercises`; backend zwraca pozycję z pustym `sets: []` (bez domyślnej serii).
5. Tymczasowe ID pozycji jest mapowane na prawdziwe ID z odpowiedzi.

Plany treningowe:

- Dwie zakładki: `mine` (własne) i `builtin` (`creatorUserId=null`). Cudze plany nigdy się nie pokazują, nawet publiczne (ADR 055).
- Tworzenie treningu z planu: użytkownik wybiera plan w `WorkoutFormModal`; lista pokazuje tylko własne plany, ulubione na początku; plany wbudowane to szablony, które użytkownik najpierw kopiuje (ADR 058). `workoutPlanId` trafia do body żądania `POST /api/workouts`. Klient dodaje potem wszystkie ćwiczenia planu (`startFromPlan.ts`, po jednym żądaniu w kolejce, ADR 076); `workoutPlanId` to żywa referencja, a nie snapshot.
- Podpowiedź z planu w `WorkoutDetailScreen` (tylko DRAFT): `nextFromPlan` jest wyliczane na frontendzie z `DataContext.plans`, bez dodatkowego wywołania API: `plan.items.sort(orderInPlan).filter(!added && !skipped).first()`. UI: baner „Kolejne z planu”, tylko gdy w treningu brakuje ćwiczenia z planu; `⏭` wywołuje `skipPlanExercise(workoutId, exerciseId)`. Ręczny `ExerciseSelectionModal` działa równolegle.
- `skipPlanExercise` jest optymistyczne: aktualizuje `workout.skippedPlanExerciseIds` lokalnie + w IndexedDB, potem `POST /api/workouts/:id/skip-plan-exercise`, a gdy API odmówi, wycofuje zmianę.

## Wrażliwe miejsca

- `authFetch` używa `cache: "no-cache"` (#473): serwer jest pytany zawsze, ale niezmieniona odpowiedź (304) nie jest pobierana ponownie. `no-store` pobierałoby wszystko co 2 minuty.
- Nowy adres zewnętrzny (mapa, zdjęcia, API) trzeba dopisać do nagłówka `Content-Security-Policy-Report-Only` w `frontend/vercel.json` (#484); naruszenia widać w konsoli przeglądarki.
- Ekran, który nie leży na drodze do treningu, jest eksportowany z `index.ts` swojej funkcji przez `lazyScreen` (`src/utils/lazyScreen.tsx`, #477), więc ma osobny plik. Importuj go z funkcji, nigdy z pliku komponentu, bo wróci do paczki startowej.
- **CRUD planów działa tylko online:** `createPlan`, `updatePlan`, `deletePlan`, `duplicatePlan` offline od razu rzucają błąd. `skipPlanExercise` i podpowiedź z planu działają w pełni offline.
- **Znany dług lintowania:** reguły React Compiler (`react-hooks/set-state-in-effect`, `refs`, `purity`, `immutability`, `preserve-manual-memoization`) są ustawione na `warn` w `eslint.config.js`, bo istniejący kod (setState w efektach, refy odzwierciedlane podczas renderowania) je narusza. CI kończy się niepowodzeniem tylko przy błędach lintowania.
- Nowy stan globalny dodawaj wyłącznie w `contexts/data`; UI poszczególnych funkcji trzymaj w `features/`, a współdzielone UI w `components/`.
- **Wyjątek: siłownie.** `utils/gyms.ts` ma własny mały store (IndexedDB `gyms` + `EventTarget` czytany przez `useGyms()`), poza `DataContext`. Siłownie to w większości tylko czytany publiczny katalog (~1,6 tys. wierszy) używany wyłącznie przez wybieraki siłowni, które renderują się też poza konsumentami `DataContext`; trzymanie go w kontekście przerysowywałoby każdego konsumenta danych przy odświeżeniu katalogu. `useDataStore` go odświeża (`refreshGymsIfStale`: przy starcie, potem najwyżej raz na 12 h; ADR 018). Nie kopiuj tego dla danych użytkownika: treningi, ćwiczenia, plany i statystyki zostają w `DataContext`.
- **Odświeżenie, które nic nie zmieniło, nic nie kosztuje.** Działa co 2 minuty. `localStore.replaceWorkouts` zapisuje tylko treningi zmienione w odpowiedzi, a stan przechodzi przez `keepUnchanged`: te same obiekty, a gdy nic się nie różni, ta sama lista, więc żaden ekran nie liczy statystyk od nowa. Nowe listy z serwera w `useDataSync` / `useDataStore` też tego potrzebują. Obliczenia na historii biorą najpierw jedno ćwiczenie (`workoutSummary.ts`, `machineRatio.ts`), a lista historii rysuje po 60 treningów.
- **Wyjątek: maszyny siłowni (#304, ADR 035).** `utils/gymMachines.ts` naśladuje store siłowni (IndexedDB `gymMachines` + `EventTarget` czytany przez `useGymMachines()`), choć maszyny to prywatne dane użytkownika: wiszą na katalogu siłowni, to kilka wierszy na użytkownika i czytają je ekrany statystyk poza przebiegiem treningu. Ceną jest własne odświeżanie (`useDataStore` przy starcie i krótkie czekanie w `addExerciseToWorkout` na świeżym urządzeniu) i własna kolejność kolejki (`sendQueuedGymMachine` zanim pozycja podłączy maszynę). To ostatni taki wyjątek: następna encja użytkownika idzie do `DataContext`.
- **Aktualizacje PWA są ręczne („prompt”).** Przeglądarka szuka nowego service workera tylko przy pełnym wczytaniu strony, a zainstalowana PWA wznowiona z tła (iOS) nigdy się nie przeładowuje, więc `utils/pwaUpdate.ts` woła `registration.update()`, gdy strona znów staje się widoczna, i co 30 min, gdy jest widoczna (offline pomija). Nowa wersja włącza się tylko po „Odśwież” w `UpdateBanner` albo „Zainstaluj nową wersję” w Ustawienia → Synchronizacja; nigdy sama (przerwałaby trening). `applyPwaUpdate` samo przeładowuje stronę, gdy nowy worker już działa: biblioteka robi to tylko na stronie, którą worker obsługiwał od wczytania, więc po pierwszym wejściu albo twardym odświeżeniu przycisk nic nie robił.
- Teksty widoczne dla użytkownika są po polsku (teksty UI, `alert()`, błędy pokazywane użytkownikowi); komentarze i identyfikatory są po angielsku. Nie tłumacz ich.
- Aplikacja natywna ma tę samą logikę w `mobile/src/domain/`: zobacz `docs/areas/two-clients.md`.

## Gdzie szukać

```
frontend/src/
  main.tsx / App.tsx        – bootstrap + top-level providers
  contexts/
    AuthContext.tsx         – login/register/logout, JWT token in localStorage, offline fallback
    data/                   – the only global data store, split into domain hooks:
      DataContext.tsx           – provider composing the hooks below
      useDataStore.ts           – state, refs, shared helpers (temp IDs, sync queue, stats cache)
      useDataSync.ts            – bootstrap from IndexedDB + SyncManager lifecycle
      useWorkoutActions.ts      – workout mutations
      useWorkoutItemActions.ts  – workout item / set mutations
      useExerciseActions.ts     – exercise mutations
      usePlanActions.ts         – plan mutations (online-only)
      hooks.ts                  – useData + selector hooks (useWorkoutData, ...)
      types.ts                  – DataContextType, WorkoutNotFoundError
  features/                 – feature-driven UI, each with components/ + barrel index.ts
    auth/ workouts/ exercises/ plans/ stats/ menu/
  components/               – shared UI only: ui/ icons/ layouts/ navigation/ app/
  hooks/                    – useNavigation (custom SPA router), useTheme
  utils/
    localStore.ts           – IndexedDB wrapper (stores: workouts, exercises, stats, plans, activeWorkout, pendingSync, metadata)
    syncManager.ts          – background sync (every 2 min; the first pass only sends the queue, `useDataSync` then fetches once) + offline operation queue + retry (max 3)
    auth.ts                 – authFetch (auto 401 handling) + getAuthHeaders
    workoutTimer.ts         – workout duration helper (has unit tests)
  config/api.ts             – API_BASE (single source; VITE_API_URL, default http://localhost:3000)
  types/                    – domain types (workout.ts, exercise.ts, ...)
  constants/                – muscleGroups, etc.
```

Polecenia (w `frontend/`):

```bash
npm run dev          # Vite dev server, port 5173
npm run typecheck    # tsc -b
npm run build        # tsc -b && vite build
npm run lint         # eslint
npm test             # vitest run
npm run test:layout  # window and computer layout in a real browser, needs the local stack
```

- Architektura offline: `frontend/docs/OFFLINE.md` i `docs/modules/offline-sync.md`.
- Architektura systemu: `docs/ARCHITECTURE.md`. Wdrożenie: Vercel (`frontend/vercel.json`).
