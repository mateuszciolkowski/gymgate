---
id: sync
diagrams:
  - overview
  - stage-pull
collection: sync.postman_collection.json
code:
  - backend/src/modules/sync/sync.routes.ts
  - backend/src/modules/sync/sync.controller.ts
  - backend/src/modules/sync/sync.schema.ts
  - backend/src/modules/sync/sync.service.ts
  - backend/src/modules/sync/sync.repository.ts
  - backend/src/modules/sync/sync.pull.service.ts
  - backend/src/modules/sync/sync.pull.repository.ts
  - backend/src/common/middleware/rateLimit.ts
  - backend/src/index.ts
  - backend/prisma/migrations/20261115120000_add_sync_changes/migration.sql
  - backend/prisma/migrations/20261116120000_add_sync_operations/migration.sql
  - mobile/src/sync/engine.ts
  - mobile/src/sync/push.ts
  - mobile/src/sync/pull.ts
  - mobile/src/sync/outbox.ts
  - mobile/src/sync/apply.ts
  - mobile/src/sync/issues.ts
  - mobile/src/db/schema.ts
---

# App sync

## How it works, step by step

Pictures: [`overview.svg`](diagrams/en/overview.svg) (the whole cycle) and
[`stage-pull.svg`](diagrams/en/stage-pull.svg) (pulling in detail); Polish:
[`pl/overview.svg`](diagrams/pl/overview.svg), [`pl/stage-pull.svg`](diagrams/pl/stage-pull.svg).
The native app works offline: it keeps its own copy of the user's data on the phone and talks to
the server in cycles. The PWA does not take part: it writes straight to the server, and the app
picks its changes up.

1. **A change on the phone.** Every change the user makes in the app (a workout, an exercise, a
   set, a plan) is saved on the phone at once and put in a queue of changes waiting to be sent.
   Each queued change has its own identifier.
2. **Sending.** When the app starts, comes back to the foreground, gets a connection, after a
   change and every two minutes, it sends the queue in batches of up to 100 changes.
3. **The server checks each change.** A change it has already seen (the same identifier sent
   again, e.g. after a lost answer) is not done twice: the server returns the answer it gave the
   first time. A new change is done on its own; a change that breaks a rule is refused with a
   reason, and the rest of the batch still goes through.
4. **The change log.** Every saved change, whether it came from the app or from the PWA, is
   written by the database itself to a log of changes.
5. **What the app does with the answers.** A done (or repeated) change leaves the queue. A
   refused change leaves the queue and becomes a problem the user sees: they can fix and resend
   it, or drop it and take the server's version. When the server cannot be reached, nothing is
   lost: the queue stays and the app tries again later.
6. **Pulling.** After sending, the app pulls. The first time (or when asked to start over) it
   pulls a full copy of the user's data, page by page, and gets a bookmark (a cursor). Later it
   pulls only what changed since its bookmark, including what the user did in the PWA, and moves
   the bookmark on.
7. **Starting over.** A bookmark older than 90 days is too old: the server says so and the app
   pulls a full copy again, keeping its queue.

The rest of this section is the technical description.

## Purpose

The app is offline-first (ADR [006](../../adr/006-two-clients-one-backend.md),
[`two-clients.md`](../../areas/two-clients.md)): its local database (`mobile/src/db/schema.ts`)
holds the user's workouts, items, sets, exercises, plans and pending notes; every write is an
operation in the local `outbox`. Sync is the mechanism that moves those operations to the server
and the server's changes back. It does not describe each business operation: those belong to
the workout, plan and exercise processes; here `workout.create` stands for all of them.

Diagrams: `overview` (push and pull) and `stage-pull` (snapshot paging and resync); sources in
`diagrams/*.diagram.toml`. Tests:
[`e2e/sync.postman_collection.json`](e2e/sync.postman_collection.json).

## Actors

| Lane | Who | Calls |
|---|---|---|
| User (app) | the native app, with its mobile session token | `POST /api/sync/push`, `GET /api/sync/pull` |
| User (PWA) | the PWA, with its own token, same account | ordinary REST writes, e.g. `POST /api/workouts` |
| System | the backend and the database triggers | `processOne`, `replayOf`, `gg_sync_log_change`, `snapshot`, `incremental` |

## Triggers

- The app's sync engine runs one cycle (push, then pull) on start, foreground, reconnect, a local
  write (after a 2 s debounce), every 2 minutes and on the user's "refresh" in settings, which
  also forces a full snapshot. So do the app updates that add gyms and gym machines (#304): their
  local migration clears the cursor, unsent changes stay.
- The PWA writes through its ordinary endpoints; the triggers log the change.
- The server purges the change log and the stored operations older than 90 days at start and
  every 24 hours (`purgeOldSyncData`).

## Rules

### Push (`POST /api/sync/push`)

Body: `deviceId` (1–128 characters) and `ops`, each a flat object `{ opId, type, at, ...fields }`.
The envelope is checked first; one bad operation never fails the whole request.

| HTTP | Error | When |
|---|---|---|
| 401 | `Nieprawidłowy lub wygasły token` | no or bad token |
| 400 | `Nieprawidłowe dane`, `Wymagana jest co najmniej jedna operacja` | `ops` is empty |
| 400 | `Nieprawidłowe dane`, `Co najwyżej 100 operacji w jednym żądaniu` | more than 100 operations |
| 429 | `Zbyt wiele żądań synchronizacji. Spróbuj ponownie za chwilę.` | more than 60 pushes per minute per user |

Then every operation, in order, in its own transaction that starts by locking the user row:

1. **Replay check** (`sync_operations`): an `opId` already stored for this user returns the stored
   result; a stored `applied` comes back as `duplicate`, a `rejected` or `superseded` unchanged.
   An `opId` stored for another user is `rejected` with `forbidden`.
2. **Validation** of the operation against its type (`sync.schema.ts`); an unknown `type` is
   `rejected` with `unknown_type`.
3. **The handler** reuses the same services as the PWA. The change time `at` is clamped to the
   server's time; a change older than the record's `updatedAt` is `superseded` (the newer change
   wins, `current` carries the server row); equal times apply.
4. **The result** is stored in `sync_operations` with the `opId`, also when it is a rejection
   (in a second transaction), so a replay always returns the same answer.

Per-operation results (`data.results[]`, always HTTP 200):

| `status` | Meaning | `code` |
|---|---|---|
| `applied` | done | none |
| `duplicate` | replay of an applied operation, nothing done | none |
| `superseded` | a newer change is on the server, or a coach sent the plan later ([coach process](../coach/process.md)), `current` is its row | none |
| `rejected` | permanent refusal, `error` is the message, `current` the server row or null | `validation`, `not_found`, `forbidden`, `conflict`, `bad_request`, `stale_start`, `unknown_type` |

Examples of the representative operation: `workout.create` with `startedAt` older than 30 days
is `rejected` with `stale_start` (`Czas startu treningu jest starszy niż 30 dni`); a
`workout.create` for an id that already exists for the same user is `applied` (idempotent
create) even under a new `opId`. `gym.create|update|delete` follow the exercise rules;
`gymMachine.create|update|delete` work on the user's own machines only (another user's machine is
`not_found`, #304). The first two may carry `brand` (ADR 169) and `sharedId`, a ready machine that gives its photo; one that is gone is ignored (ADR 167). `item.add` and `item.update` may carry `gymMachineId` and `usualRatio`: another
user's or a missing machine is stored as no machine, the item is still saved, and `item.update`
changes only the fields it carries. And
`profile.setDefaultGym` sets the default gym (the last write wins) and `profile.setWeeklyGoals`
the weekly goals, merged into the stored ones by week under the user-row lock (ADR 026);
`profile.setBodyWeight` sets or removes one day of the body weight log, merged the same way (ADR 038);
`profile.setExerciseTimed` keeps whether the user measures one exercise in time or in repetitions, merged by exercise (ADR 128);
`profile.setHintSettings` changes the settings of the weight hints: only the changed ones are sent, merged exercise by exercise (ADR 149);
`profile.setTrainingSettings` does the same for the training settings (reserve, warm-up, plates, rest, weight step, unit), key by key (ADR 173);
`profile.setActivePlan` sets or clears the active plan (the last write wins, ADR 067); a plan that no longer exists answers `superseded`.

### Change log (triggers)

The migration `add_sync_changes` puts the trigger function `gg_sync_log_change` on workouts,
items, sets, exercises, exercise photos, plans, plan items, favourite plans, pending notes and
users; the migration `add_gym_machines` adds `gg_sync_log_gym_machine` on gym machines (scoped
to their owner). Every insert, update and delete writes one `sync_changes` row: the entity, its id, the
transaction id and the user it concerns (null for global records). The log only says that a
record changed; it holds no data. This is how a PWA write reaches the app without any code in
the PWA paths.

### Pull (`GET /api/sync/pull`)

Query: nothing (snapshot, page 1), `snapshotToken` (next snapshot page) or `cursor`
(incremental). Every response has `cursor`, `hasMore`, `resyncRequired`, `upserts`, `deletes`
and `serverTime`; snapshot pages also have `snapshotToken`.

- **Snapshot**: page 1 carries the visible exercises, gyms, the user's own gym machines (the named ordinary ones only with `ordinaryMachines=1`, ADR 165), plans, pending notes, the `profile` and the
  first 200 workouts with their items and sets; while more workouts remain, `hasMore` is true and
  `snapshotToken` asks for the next page, which carries only workouts, items and sets. The
  `cursor` is taken before anything is read and is the same on every page; changes made while
  paging come with the first incremental pull.
- **Incremental**: at most 500 log rows after the cursor. For each changed record the server
  returns its current state as the user sees it: visible goes to `upserts`, otherwise to
  `deletes`. Only rows of transactions that have finished are read, so an open transaction is
  never skipped.
- **Resync**: a cursor issued more than 90 days ago answers `resyncRequired: true` with
  `cursor: null` and no data.

| HTTP | Error | When |
|---|---|---|
| 400 | `Nieprawidłowy kursor` | `cursor` is not `v1.<txid>.<seq>.<issuedAtMs>` |
| 400 | `Nieprawidłowy token pobierania` | `snapshotToken` cannot be decoded |
| 400 | `Nieprawidłowe dane`, `Podaj cursor albo snapshotToken, nie oba` | both are sent |
| 429 | `Zbyt wiele żądań synchronizacji. Spróbuj ponownie za chwilę.` | more than 60 pulls per minute per user |

### What the app does with the results (`mobile/src/sync/`)

- `applied`, `duplicate`, `superseded`: the operation leaves the outbox; for `superseded` the
  app writes the server's `current` over its local record.
- `rejected`: the operation stays in the outbox as rejected and opens a row in `sync_issues`;
  the user can retry it after an edit (a new `opId`) or discard it (the local record goes back
  to the server's version, or is deleted when the server has none). A discarded `exercise.delete`
  restores the exercise from `current` and then pulls a snapshot, because the local delete had
  already removed its workout items, sets and plan items.
- No connection, a timeout, 401, 408, 429, 502, 503, 504: the batch stays untouched (same
  `opId`s) and the engine retries after 5 s, 15 s, 60 s, then every 5 minutes, without limit.
- Another failure of a batch: the batch is halved down to one operation; a single operation
  refused with a 4xx that keeps failing is parked as an issue with code `push_failed`, so the
  queue behind it moves on.
- Pull: without a stored cursor, on `resyncRequired` or on a forced refresh the app pulls a
  snapshot (each page in one local transaction, the cursor stored with the last page, local
  workouts the server no longer has are removed); otherwise it pulls incrementally while
  `hasMore`. A record with an unsent operation is not overwritten by a pull. A deleted gym
  machine leaves its local items without a machine; a deleted gym takes its machines with it.
- A cursor the server answers with 400 is not reset by the app: the cycle fails and is retried
  with the backoff above (see open questions).

## Side effects

- `sync_operations`: one row per processed `opId`, with its result; purged after 90 days.
- `sync_changes`: one row per changed record, from the PWA and the app alike; purged after 90
  days.
- `workout.create` may make the new workout the user's active workout; the profile change is
  logged too and arrives in the next pull.

## Not covered by the e2e tests

- Everything the app does on the phone (outbox, retries and backoff, batch halving, parking,
  `sync_issues`, applying pulls to the local database) has no step in the diagrams: it is
  tested by the app's unit tests in `mobile/src/sync/*.test.ts`. No diagram task needs
  `external = "device"`.
- The cursor's safety against open transactions and the 500-row incremental page: they need
  concurrent transactions or more than 500 changes and are covered by
  `backend/src/modules/sync/sync-pull.itest.ts`.
- `superseded` and the other operation types: covered by `sync-push.itest.ts` and by the
  workout, plan and exercise processes.

## ADRs

[006](../../adr/006-two-clients-one-backend.md) (two clients, one backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (this folder). Endpoint contract:
[`API.md`](../../../backend/src/modules/sync/API.md).

## Open questions

- The app keeps a push batch under 60 kB because it assumes a 100 kB body limit
  (`MAX_BATCH_BYTES` in `push.ts`), but the server accepts 1 MB (`express.json` in `app.ts`):
  harmless, the comment is stale.
- A cursor the server refuses with 400 (`Nieprawidłowy kursor`) is never replaced by the app:
  every cycle fails until the user forces a refresh. Whether the app should fall back to a
  snapshot is not decided.

<!-- PL -->

# Synchronizacja aplikacji

## Jak to działa, krok po kroku

Rysunki: [`overview.svg`](diagrams/en/overview.svg) (cały cykl) i
[`stage-pull.svg`](diagrams/en/stage-pull.svg) (pobieranie w szczegółach); po polsku:
[`pl/overview.svg`](diagrams/pl/overview.svg), [`pl/stage-pull.svg`](diagrams/pl/stage-pull.svg).
Aplikacja natywna działa offline: trzyma własną kopię danych użytkownika w telefonie i rozmawia z
serwerem w cyklach. PWA w tym nie uczestniczy: zapisuje prosto na serwerze, a aplikacja zbiera jej
zmiany.

1. **Zmiana w telefonie.** Każda zmiana, którą użytkownik robi w aplikacji (trening, ćwiczenie,
   seria, plan), od razu zapisuje się w telefonie i trafia do kolejki zmian czekających na
   wysłanie. Każda zmiana w kolejce ma własny identyfikator.
2. **Wysyłanie.** Gdy aplikacja startuje, wraca na pierwszy plan, odzyskuje połączenie, po zmianie
   i co dwie minuty, wysyła kolejkę w paczkach do 100 zmian.
3. **Serwer sprawdza każdą zmianę.** Zmiana, którą już widział (ten sam identyfikator wysłany
   ponownie, np. po zgubionej odpowiedzi), nie jest wykonywana drugi raz: serwer oddaje odpowiedź,
   którą dał za pierwszym razem. Nowa zmiana wykonuje się osobno; zmiana łamiąca regułę jest
   odrzucana z powodem, a reszta paczki i tak przechodzi.
4. **Dziennik zmian.** Każdą zapisaną zmianę, czy przyszła z aplikacji, czy z PWA, baza danych
   sama wpisuje do dziennika zmian.
5. **Co aplikacja robi z odpowiedziami.** Zmiana wykonana (albo powtórzona) wychodzi z kolejki.
   Zmiana odrzucona wychodzi z kolejki i staje się problemem, który użytkownik widzi: może ją
   poprawić i wysłać ponownie albo porzucić i przyjąć wersję z serwera. Gdy serwer jest
   nieosiągalny, nic nie ginie: kolejka zostaje, a aplikacja próbuje później.
6. **Pobieranie.** Po wysłaniu aplikacja pobiera. Za pierwszym razem (albo gdy poproszono o start
   od nowa) pobiera pełną kopię danych użytkownika, strona po stronie, i dostaje zakładkę
   (kursor). Później pobiera tylko to, co zmieniło się od zakładki, łącznie z tym, co użytkownik
   zrobił w PWA, i przesuwa zakładkę.
7. **Start od nowa.** Zakładka starsza niż 90 dni jest za stara: serwer to mówi, a aplikacja
   pobiera pełną kopię jeszcze raz, zachowując kolejkę.

Dalsza część to opis techniczny.

## Cel

Aplikacja działa offline-first (ADR [006](../../adr/006-two-clients-one-backend.md),
[`two-clients.md`](../../areas/two-clients.md)): jej lokalna baza (`mobile/src/db/schema.ts`)
trzyma treningi, pozycje, serie, ćwiczenia, plany i notatki oczekujące użytkownika; każdy zapis to
operacja w lokalnym `outbox`. Synchronizacja to mechanizm, który przenosi te operacje na serwer, a
zmiany z serwera z powrotem. Nie opisuje każdej operacji biznesowej: te należą do procesów
treningu, planów i ćwiczeń; tu `workout.create` występuje za wszystkie.

Diagramy: `overview` (wysyłanie i pobieranie) i `stage-pull` (strony pełnej kopii i resync);
źródła w `diagrams/*.diagram.toml`. Testy:
[`e2e/sync.postman_collection.json`](e2e/sync.postman_collection.json).

## Aktorzy

| Tor | Kto | Wywołuje |
|---|---|---|
| Użytkownik (aplikacja) | aplikacja natywna, z tokenem sesji mobilnej | `POST /api/sync/push`, `GET /api/sync/pull` |
| Użytkownik (PWA) | PWA, z własnym tokenem, to samo konto | zwykłe zapisy REST, np. `POST /api/workouts` |
| System | backend i wyzwalacze bazy | `processOne`, `replayOf`, `gg_sync_log_change`, `snapshot`, `incremental` |

## Wyzwalacze

- Silnik synchronizacji aplikacji wykonuje jeden cykl (push, potem pull) przy starcie, powrocie na
  pierwszy plan, odzyskaniu połączenia, lokalnym zapisie (po 2 s zwłoki), co 2 minuty i na
  „odśwież” użytkownika w ustawieniach, które wymusza też pełną kopię. Tak samo działają aktualizacje
  aplikacji dodające siłownie i maszyny (#304): ich lokalna migracja czyści kursor, niewysłane
  zmiany zostają.
- PWA zapisuje przez swoje zwykłe endpointy; wyzwalacze wpisują zmianę do dziennika.
- Serwer czyści dziennik zmian i zapisane operacje starsze niż 90 dni przy starcie i co 24
  godziny (`purgeOldSyncData`).

## Reguły

### Push (`POST /api/sync/push`)

Treść: `deviceId` (1–128 znaków) i `ops`, każda jako płaski obiekt `{ opId, type, at, ...fields }`.
Najpierw sprawdzana jest koperta; jedna zła operacja nigdy nie psuje całego żądania.

| HTTP | Błąd | Kiedy |
|---|---|---|
| 401 | `Nieprawidłowy lub wygasły token` | brak albo zły token |
| 400 | `Nieprawidłowe dane`, `Wymagana jest co najmniej jedna operacja` | `ops` jest puste |
| 400 | `Nieprawidłowe dane`, `Co najwyżej 100 operacji w jednym żądaniu` | więcej niż 100 operacji |
| 429 | `Zbyt wiele żądań synchronizacji. Spróbuj ponownie za chwilę.` | więcej niż 60 pushy na minutę na użytkownika |

Potem każda operacja, po kolei, we własnej transakcji, która zaczyna się od blokady wiersza
użytkownika:

1. **Sprawdzenie powtórki** (`sync_operations`): `opId` już zapisany dla tego użytkownika zwraca
   zapisany wynik; zapisane `applied` wraca jako `duplicate`, `rejected` albo `superseded` bez
   zmian. `opId` zapisany dla innego użytkownika jest `rejected` z `forbidden`.
2. **Walidacja** operacji według jej typu (`sync.schema.ts`); nieznany `type` jest `rejected` z
   `unknown_type`.
3. **Handler** używa tych samych serwisów co PWA. Czas zmiany `at` jest przycinany do czasu
   serwera; zmiana starsza niż `updatedAt` rekordu jest `superseded` (wygrywa nowsza zmiana,
   `current` niesie wiersz z serwera); równe czasy się stosuje.
4. **Wynik** jest zapisywany w `sync_operations` z `opId`, także gdy to odmowa (w drugiej
   transakcji), więc powtórka zawsze dostaje tę samą odpowiedź.

Wyniki operacji (`data.results[]`, zawsze HTTP 200):

| `status` | Znaczenie | `code` |
|---|---|---|
| `applied` | wykonana | brak |
| `duplicate` | powtórka wykonanej operacji, nic nie zrobiono | brak |
| `superseded` | na serwerze jest nowsza zmiana albo trener wysłał plan później ([proces trenera](../coach/process.md)), `current` to jej wiersz | brak |
| `rejected` | trwała odmowa, `error` to komunikat, `current` wiersz z serwera albo null | `validation`, `not_found`, `forbidden`, `conflict`, `bad_request`, `stale_start`, `unknown_type` |

Przykłady dla operacji reprezentatywnej: `workout.create` ze `startedAt` starszym niż 30 dni jest
`rejected` z `stale_start` (`Czas startu treningu jest starszy niż 30 dni`); `workout.create` dla
id, które już istnieje u tego samego użytkownika, jest `applied` (idempotentne tworzenie) nawet
pod nowym `opId`. `gym.create|update|delete` działają według zasad ćwiczeń;
`gymMachine.create|update|delete` działają tylko na własnych maszynach użytkownika (cudza maszyna to
`not_found`, #304). Dwie pierwsze mogą nieść `brand` (ADR 169) i `sharedId`, gotową maszynę, która daje swoje zdjęcie; usunięta jest pomijana (ADR 167). `item.add` i `item.update` mogą nieść `gymMachineId` i `usualRatio`: cudza albo
nieistniejąca maszyna zapisuje się jako brak maszyny, pozycja i tak się zapisuje, a `item.update`
zmienia tylko pola, które niesie. A
`profile.setDefaultGym` ustawia siłownię domyślną (wygrywa ostatni zapis), a `profile.setWeeklyGoals`
cele tygodniowe, scalane z zapisanymi po tygodniach pod blokadą wiersza użytkownika (ADR 026);
`profile.setBodyWeight` ustawia albo usuwa jeden dzień dziennika wagi ciała, scalany tak samo (ADR 038);
`profile.setExerciseTimed` zapisuje, czy użytkownik mierzy jedno ćwiczenie czasem, czy powtórzeniami, scalane po ćwiczeniu (ADR 128);
`profile.setHintSettings` zmienia ustawienia podpowiedzi ciężaru: idą tylko zmienione, scalane ćwiczenie po ćwiczeniu (ADR 149);
`profile.setTrainingSettings` robi to samo z ustawieniami treningu (zapas, rozgrzewka, talerze, przerwa, krok ciężaru, jednostka), klucz po kluczu (ADR 173);
`profile.setActivePlan` ustawia albo czyści aktywny plan (wygrywa ostatni zapis, ADR 067); plan, którego już nie ma, daje `superseded`.

### Dziennik zmian (wyzwalacze)

Migracja `add_sync_changes` zakłada funkcję wyzwalacza `gg_sync_log_change` na treningach,
pozycjach, seriach, ćwiczeniach, zdjęciach ćwiczeń, planach, pozycjach planów, ulubionych planach,
notatkach oczekujących i użytkownikach; migracja `add_gym_machines` dokłada
`gg_sync_log_gym_machine` na maszynach (zakres: ich właściciel). Każdy insert, update i delete zapisuje jeden wiersz
`sync_changes`: encję, jej id, id transakcji i użytkownika, którego dotyczy (null dla rekordów
globalnych). Dziennik mówi tylko, że rekord się zmienił; nie trzyma danych. Tak zapis w PWA
dociera do aplikacji bez żadnego kodu w ścieżkach PWA.

### Pull (`GET /api/sync/pull`)

Zapytanie: nic (pełna kopia, strona 1), `snapshotToken` (następna strona kopii) albo `cursor`
(przyrostowo). Każda odpowiedź ma `cursor`, `hasMore`, `resyncRequired`, `upserts`, `deletes` i
`serverTime`; strony pełnej kopii mają też `snapshotToken`.

- **Pełna kopia**: strona 1 niesie widoczne ćwiczenia, siłownie, własne maszyny użytkownika (nazwane zwykłe tylko z `ordinaryMachines=1`, ADR 165), plany, notatki oczekujące, `profile` i
  pierwsze 200 treningów z pozycjami i seriami; dopóki zostały treningi, `hasMore` jest true, a
  `snapshotToken` prosi o następną stronę, która niesie tylko treningi, pozycje i serie. `cursor`
  jest brany, zanim cokolwiek zostanie przeczytane, i jest taki sam na każdej stronie; zmiany
  zrobione w trakcie stronicowania przychodzą z pierwszym pobraniem przyrostowym.
- **Przyrostowo**: najwyżej 500 wierszy dziennika po kursorze. Dla każdego zmienionego rekordu
  serwer oddaje jego obecny stan tak, jak widzi go użytkownik: widoczny trafia do `upserts`,
  inaczej do `deletes`. Czytane są tylko wiersze zakończonych transakcji, więc otwarta transakcja
  nigdy nie zostaje pominięta.
- **Resync**: kursor wydany ponad 90 dni temu odpowiada `resyncRequired: true` z `cursor: null`
  i bez danych.

| HTTP | Błąd | Kiedy |
|---|---|---|
| 400 | `Nieprawidłowy kursor` | `cursor` nie ma postaci `v1.<txid>.<seq>.<issuedAtMs>` |
| 400 | `Nieprawidłowy token pobierania` | `snapshotToken` nie daje się odczytać |
| 400 | `Nieprawidłowe dane`, `Podaj cursor albo snapshotToken, nie oba` | wysłano oba |
| 429 | `Zbyt wiele żądań synchronizacji. Spróbuj ponownie za chwilę.` | więcej niż 60 pobrań na minutę na użytkownika |

### Co aplikacja robi z wynikami (`mobile/src/sync/`)

- `applied`, `duplicate`, `superseded`: operacja wychodzi z outboxa; przy `superseded` aplikacja
  zapisuje `current` z serwera na swój lokalny rekord.
- `rejected`: operacja zostaje w outboxie jako odrzucona i otwiera wiersz w `sync_issues`;
  użytkownik może ją ponowić po poprawce (nowy `opId`) albo porzucić (lokalny rekord wraca do
  wersji z serwera albo jest usuwany, gdy serwer go nie ma). Porzucone `exercise.delete` przywraca
  ćwiczenie z `current`, a potem pobiera snapshot, bo lokalne usunięcie zdjęło już jego ćwiczenia
  w treningach, serie i pozycje planów.
- Brak połączenia, timeout, 401, 408, 429, 502, 503, 504: paczka zostaje nietknięta (te same
  `opId`) i silnik ponawia po 5 s, 15 s, 60 s, potem co 5 minut, bez limitu.
- Inna porażka paczki: paczka jest dzielona na pół aż do jednej operacji; pojedyncza operacja
  odrzucana kodem 4xx, która dalej nie przechodzi, jest odkładana jako problem z kodem
  `push_failed`, żeby kolejka za nią ruszyła.
- Pull: bez zapisanego kursora, przy `resyncRequired` albo przy wymuszonym odświeżeniu aplikacja
  pobiera pełną kopię (każda strona w jednej lokalnej transakcji, kursor zapisany z ostatnią
  stroną, lokalne treningi, których serwer już nie ma, są usuwane); inaczej pobiera przyrostowo,
  dopóki `hasMore`. Rekord z niewysłaną operacją nie jest nadpisywany przez pobranie. Usunięta
  maszyna zostawia lokalne pozycje bez maszyny; usunięta siłownia zabiera swoje maszyny.
- Kursora, na który serwer odpowiada 400, aplikacja nie resetuje: cykl pada i jest ponawiany z
  powyższym odstępem (zobacz otwarte pytania).

## Skutki uboczne

- `sync_operations`: jeden wiersz na przetworzony `opId`, z wynikiem; czyszczony po 90 dniach.
- `sync_changes`: jeden wiersz na zmieniony rekord, tak samo z PWA i z aplikacji; czyszczony po 90
  dniach.
- `workout.create` może uczynić nowy trening aktywnym treningiem użytkownika; zmiana profilu też
  trafia do dziennika i przychodzi przy następnym pobraniu.

## Czego nie pokrywają testy e2e

- Wszystko, co aplikacja robi w telefonie (outbox, ponowienia i odstępy, dzielenie paczki,
  odkładanie, `sync_issues`, nakładanie pobrań na lokalną bazę), nie ma kroku na diagramach:
  testują to testy jednostkowe aplikacji w `mobile/src/sync/*.test.ts`. Żadne zadanie diagramu nie
  potrzebuje `external = "device"`.
- Odporność kursora na otwarte transakcje i strona przyrostowa po 500 wierszy: wymagają
  równoległych transakcji albo ponad 500 zmian i pokrywa je
  `backend/src/modules/sync/sync-pull.itest.ts`.
- `superseded` i pozostałe typy operacji: pokrywają je `sync-push.itest.ts` oraz procesy treningu,
  planów i ćwiczeń.

## ADR-y

[006](../../adr/006-two-clients-one-backend.md) (dwa klienty, jeden backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (ten folder). Kontrakt endpointów:
[`API.md`](../../../backend/src/modules/sync/API.md).

## Otwarte pytania

- Aplikacja trzyma paczkę pusha poniżej 60 kB, bo zakłada limit treści 100 kB
  (`MAX_BATCH_BYTES` w `push.ts`), a serwer przyjmuje 1 MB (`express.json` w `app.ts`):
  nieszkodliwe, komentarz jest nieaktualny.
- Kursora odrzuconego przez serwer kodem 400 (`Nieprawidłowy kursor`) aplikacja nigdy nie
  wymienia: każdy cykl pada, dopóki użytkownik nie wymusi odświeżenia. Nie zdecydowano, czy
  aplikacja powinna wtedy przejść na pełną kopię.
