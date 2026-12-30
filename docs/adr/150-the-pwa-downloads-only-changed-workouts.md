---
paths: [backend/src/modules/sync/changedWorkouts.ts, frontend/src/utils/workoutsRefresh.ts, frontend/src/utils/localStore.ts, frontend/src/utils/syncManager.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 150 — The PWA Downloads Only the Workouts That Changed

## Context

After any change the next refresh of the PWA downloaded the whole history: 3.7 MB for 279 workouts, growing with each one (#585, audit of 2026-12-27).

## Decision

1. `POST /api/sync/workouts` takes `known`, workout id to version, and answers with `ids` of all workouts, newest first, and `changed`: in full only those the client lacks or has in another version.
2. The version is a fingerprint of the whole answer for that workout, so an edited exercise name or photo counts too. The server stores nothing.
3. The version is kept in the workout on the device. Every local change removes it, so a changed workout is always downloaded again.
4. The PWA falls back to `GET /api/workouts` when the endpoint is missing or while an admin looks at a person, where only reads are allowed.

## Alternatives considered

- `GET /api/sync/pull`, as the app does: flat rows and a cursor would need a second data model in the PWA and handling of a missed change; a fingerprint corrects itself.
- `updatedAt` of the workout: it does not move with every set or with the exercise inside.

## Consequences

- The server still reads the whole history; only the download gets smaller.
- **Guardrail:** `changedWorkouts.itest.ts`, `workoutsRefresh.test.ts`, `dataLoss.test.tsx`.

<!-- PL -->

# ADR 150 — PWA pobiera tylko treningi, które się zmieniły

## Kontekst

Po każdej zmianie najbliższe odświeżenie PWA pobierało całą historię: 3,7 MB przy 279 treningach, coraz więcej z każdym kolejnym (#585, audyt z 2026-12-27).

## Decyzja

1. `POST /api/sync/workouts` przyjmuje `known`, czyli id treningu i wersję, a oddaje `ids` wszystkich treningów, od najnowszego, oraz `changed`: w całości tylko te, których klient nie ma albo ma w innej wersji.
2. Wersja to odcisk całej odpowiedzi dla tego treningu, więc liczy się też zmieniona nazwa ćwiczenia albo zdjęcie. Serwer nic nie zapisuje.
3. Wersja leży w treningu na urządzeniu. Każda lokalna zmiana ją usuwa, więc zmieniony trening zawsze jest pobierany ponownie.
4. PWA wraca do `GET /api/workouts`, gdy endpointu nie ma albo gdy administrator ogląda konto, bo wtedy wolno tylko czytać.

## Rozważane alternatywy

- `GET /api/sync/pull`, jak w apce: płaskie wiersze i kursor wymagałyby drugiego modelu danych w PWA i obsługi pominiętej zmiany; odcisk naprawia się sam.
- `updatedAt` treningu: nie zmienia się przy każdej serii ani przy zmianie ćwiczenia w środku.

## Konsekwencje

- Serwer dalej czyta całą historię; mniejsze jest tylko pobieranie.
- **Zabezpieczenie:** `changedWorkouts.itest.ts`, `workoutsRefresh.test.ts`, `dataLoss.test.tsx`.
