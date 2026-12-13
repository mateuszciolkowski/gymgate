---
paths: [backend/prisma/schema.prisma, backend/src/modules/auth/auth.schema.ts, backend/src/modules/sync/sync.schema.ts, frontend/src/utils/progressionStore.ts, frontend/src/contexts/AuthContext.tsx, mobile/src/features/settings/progressionStore.ts, mobile/src/features/settings/adoptDeviceGoals.ts, mobile/src/db/repositories/profile.ts]
owner: @mateuszciolkowski
status: superseded
date: 2026-12-13
---

# ADR-022 – The Weekly Goal Lives on the Account

Superseded by [ADR 025](025-weekly-goal-merged-by-week.md).

## Context

ADR 013 and ADR 021 keep the weekly goal and its history on the device, so the PWA and the app of one user can show different streaks, and a new phone forgets the history. On 2026-12-13 the owner chose to keep both on the account.

## Decision

- `users.weeklyGoals` (nullable JSON) holds the list from ADR 021, `[{ week, goal }]` ordered by week. NULL means the user never set a goal: 1 workout a week.
- The whole list is replaced on a change and the last write wins, like the default gym. The PWA writes it with `PATCH /api/auth/me`, the app with the push operation `profile.setWeeklyGoals`, so it also works offline there.
- A goal kept on a device moves to the account once, only when the account has none. After that the copy on the device is cleared.
- This supersedes the storage decision of ADR 013 and the storage consequence of ADR 021. Their rules for the streak stay.

## Alternative considered

- A table with one row per change: history queries on the server, which nothing needs, for a new synced entity in both clients.

## Consequences

- In the PWA a goal change needs a connection, like the other account settings. Reading works offline from the cached user.
- Two devices changing the goal offline at the same time keep only the last list.
- **Guardrail:** `weekly-goals.itest.ts` (both write paths reach pull), `weeklyGoals.test.tsx` and `AuthContext.test.tsx` (the move from the device).

---

<!-- PL -->

# ADR-022 – Cel tygodniowy jest zapisany na koncie

Zastąpiony przez [ADR 025](025-weekly-goal-merged-by-week.md).

## Kontekst

ADR 013 i ADR 021 trzymają cel tygodniowy i jego historię na urządzeniu, więc PWA i aplikacja jednego użytkownika mogą pokazywać różne serie, a nowy telefon nie zna historii. 2026-12-13 właściciel wybrał zapis obu na koncie.

## Decyzja

- `users.weeklyGoals` (JSON, może być NULL) przechowuje listę z ADR 021, `[{ week, goal }]` uporządkowaną według tygodni. NULL oznacza, że użytkownik nigdy nie ustawił celu: 1 trening w tygodniu.
- Zmiana zastępuje całą listę i wygrywa ostatni zapis, jak przy siłowni domyślnej. PWA zapisuje ją przez `PATCH /api/auth/me`, aplikacja operacją push `profile.setWeeklyGoals`, więc działa tam też offline.
- Cel zapisany na urządzeniu przechodzi na konto raz, tylko gdy konto nie ma żadnego. Potem kopia na urządzeniu jest czyszczona.
- Zastępuje to decyzję o miejscu zapisu z ADR 013 i konsekwencję o zapisie z ADR 021. Ich zasady liczenia serii zostają.

## Rozważana alternatywa

- Tabela z wierszem na każdą zmianę: zapytania o historię po stronie serwera, których nic nie potrzebuje, kosztem nowej synchronizowanej encji w obu klientach.

## Konsekwencje

- W PWA zmiana celu wymaga połączenia, jak inne ustawienia konta. Odczyt działa offline z zapamiętanego użytkownika.
- Gdy dwa urządzenia zmienią cel offline w tym samym czasie, zostaje tylko ostatnia lista.
- **Zabezpieczenie:** `weekly-goals.itest.ts` (obie drogi zapisu trafiają do pull), `weeklyGoals.test.tsx` i `AuthContext.test.tsx` (przeniesienie z urządzenia).
