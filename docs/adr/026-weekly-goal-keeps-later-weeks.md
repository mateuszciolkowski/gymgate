---
paths: [backend/src/modules/user/user.repository.ts, backend/src/modules/user/weeklyGoals.ts, backend/src/modules/auth/auth.account.service.ts, backend/src/modules/sync/sync.service.ts, backend/src/modules/sync/sync.repository.ts, backend/prisma/schema.prisma, backend/src/modules/auth/auth.schema.ts, backend/src/modules/sync/sync.schema.ts, frontend/src/utils/progressionStore.ts, frontend/src/contexts/AuthContext.tsx, mobile/src/features/settings/progressionStore.ts, mobile/src/features/settings/adoptDeviceGoals.ts, mobile/src/db/repositories/profile.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-15
---

# ADR-026 – The Server Merges the Weekly Goal by Week and Keeps Later Weeks

## Context

Supersedes [ADR 025](025-weekly-goal-merged-by-week.md). ADR 025 merges a client's goal list into the account by week, but drops stored weeks after the request's last entry. The review of dev before the merge into main (2026-12-15) found that this loses data in the mirror case of the one ADR 025 fixed: an app that changed its goal offline in week N and pushes in week N+2 erases the goal the PWA set in week N+1, so that week is judged against the wrong goal. Both write paths also merged separately: `PATCH /api/auth/me` read the stored list without the user-row lock, so it could interleave with a sync push.

## Decision

- The goal and its per-week history stay on the account; the contract (the whole list in the request) does not change.
- The server merges the request into what it has (`mergeWeeklyGoals`):
  - The request's last entry (the current week, the only one a client changes) wins for its week.
  - Every other stored week keeps the server's goal, earlier and later ones alike.
  - Weeks the server lacks come from the request, for example goals adopted from a device.
- Both write paths call one function, `saveWeeklyGoals`, inside `runInUserTx`, so the read and the write hold the user-row lock.

## Alternative considered

- Keep ADR 025: drops a later week set by the other client when an offline change arrives late.
- Reject an operation whose last week is older than the stored last week: the offline change of its own week would be lost.

## Consequences

- A late offline push still sets the goal of its own week; it no longer removes anything else.
- Two changes to the same week still keep the last one to reach the server.
- **Guardrail:** `backend/src/modules/user/weeklyGoals.test.ts` ("a late offline push keeps a later week set by the other client"), `backend/src/modules/sync/weekly-goals.itest.ts`.

---

<!-- PL -->

# ADR-026 – Serwer scala cel tygodniowy po tygodniach i zachowuje późniejsze tygodnie

## Kontekst

Zastępuje [ADR 025](025-weekly-goal-merged-by-week.md). ADR 025 scala listę celów klienta z kontem po tygodniach, ale odrzuca zapisane tygodnie późniejsze niż ostatni wpis żądania. Przegląd dev przed mergem do main (2026-12-15) pokazał, że to gubi dane w przypadku lustrzanym do tego, który naprawił ADR 025: aplikacja, która zmieniła cel offline w tygodniu N i wysyła go w tygodniu N+2, kasuje cel ustawiony przez PWA w tygodniu N+1, więc ten tydzień jest oceniany według złego celu. Obie ścieżki zapisu scalały też osobno: `PATCH /api/auth/me` czytał zapisaną listę bez blokady wiersza użytkownika, więc mógł się przepleść z pushem synchronizacji.

## Decyzja

- Cel i jego historia po tygodniach zostają na koncie; kontrakt (cała lista w żądaniu) się nie zmienia.
- Serwer scala żądanie z tym, co ma (`mergeWeeklyGoals`):
  - Ostatni wpis żądania (bieżący tydzień, jedyny, który klient zmienia) wygrywa dla swojego tygodnia.
  - Każdy inny zapisany tydzień zachowuje cel z serwera, zarówno wcześniejszy, jak i późniejszy.
  - Tygodnie, których serwer nie ma, przychodzą z żądania, na przykład cele przeniesione z urządzenia.
- Obie ścieżki zapisu wołają jedną funkcję, `saveWeeklyGoals`, wewnątrz `runInUserTx`, więc odczyt i zapis trzymają blokadę wiersza użytkownika.

## Rozważana alternatywa

- Zostawić ADR 025: odrzuca późniejszy tydzień ustawiony przez drugiego klienta, gdy zmiana offline przychodzi z opóźnieniem.
- Odrzucać operację, której ostatni tydzień jest starszy niż ostatni zapisany: przepadłaby zmiana offline jej własnego tygodnia.

## Konsekwencje

- Spóźniony push offline dalej ustawia cel swojego tygodnia; niczego innego już nie usuwa.
- Dwie zmiany tego samego tygodnia dalej zostawiają tę, która dotarła do serwera jako ostatnia.
- **Zabezpieczenie:** `backend/src/modules/user/weeklyGoals.test.ts` („a late offline push keeps a later week set by the other client”), `backend/src/modules/sync/weekly-goals.itest.ts`.
