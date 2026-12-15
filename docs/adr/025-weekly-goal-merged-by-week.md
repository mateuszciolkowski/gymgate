---
paths: [backend/src/modules/user/weeklyGoals.ts, backend/src/modules/auth/auth.account.service.ts, backend/src/modules/sync/sync.service.ts, backend/src/modules/sync/sync.repository.ts, backend/prisma/schema.prisma, backend/src/modules/auth/auth.schema.ts, backend/src/modules/sync/sync.schema.ts, frontend/src/utils/progressionStore.ts, frontend/src/contexts/AuthContext.tsx, mobile/src/features/settings/progressionStore.ts, mobile/src/features/settings/adoptDeviceGoals.ts, mobile/src/db/repositories/profile.ts]
owner: @mateuszciolkowski
status: superseded
date: 2026-12-13
---

# ADR-025 – The Weekly Goal Lives on the Account and the Server Merges It by Week

Superseded by [ADR 026](026-weekly-goal-keeps-later-weeks.md).

## Context

Supersedes [ADR 022](022-weekly-goal-on-account.md). ADR 022 keeps the weekly goal and its history on the account, and replaces the whole list on every change (last write wins). An offline review on 2026-12-13 found that this loses data well beyond "two devices at the same time". A client whose copy is older than the other client's erases the other client's goal for a past week, so that week is judged against the wrong goal in both clients. Example: the PWA sets 4 in week N; the app, offline since before week N, sets 2 in week N+1 from its old list and pushes it.

## Decision

- The goal and its per-week history stay on the account, as in ADR 022. The PWA writes them with `PATCH /api/auth/me`, the app with the push operation `profile.setWeeklyGoals` (offline too). The request still carries the whole list, so the contract does not change.
- The server merges the request into what it has (`mergeWeeklyGoals`, both write paths):
  - The request's last entry (the current week, the only one a client changes) wins for its week.
  - Earlier weeks keep the server's goals.
  - Weeks the server lacks come from the request, for example goals adopted from a device.
  - Weeks after the request's last entry are dropped.

## Alternative considered

- Keep the replace (ADR 022): simple, but it loses another client's past weeks with no sign.
- Send only the current week: cleaner, but it changes the contract that installed app builds use, and adopting device goals needs the whole list anyway.

## Consequences

- A past week can no longer be changed through these endpoints. No client offers that.
- Two changes to the same current week still keep the last one.
- **Guardrail:** `backend/src/modules/user/weeklyGoals.test.ts`, `backend/src/modules/sync/weekly-goals.itest.ts` ("an app copy older than the PWA's keeps the PWA's past week").

---

<!-- PL -->

# ADR-025 – Cel tygodniowy jest na koncie, a serwer scala go po tygodniach

Zastąpiony przez [ADR 026](026-weekly-goal-keeps-later-weeks.md).

## Kontekst

Zastępuje [ADR 022](022-weekly-goal-on-account.md). ADR 022 trzyma cel tygodniowy i jego historię na koncie, a przy każdej zmianie zastępuje całą listę (wygrywa ostatni zapis). Przegląd pracy offline z 2026-12-13 pokazał, że to gubi dane nie tylko przy „dwóch urządzeniach naraz”. Klient, którego kopia jest starsza niż kopia drugiego klienta, kasuje cel drugiego klienta z minionego tygodnia, więc ten tydzień jest oceniany według złego celu w obu klientach. Przykład: PWA ustawia 4 w tygodniu N; aplikacja, offline od przed tygodnia N, ustawia 2 w tygodniu N+1 ze swojej starej listy i ją wysyła.

## Decyzja

- Cel i jego historia po tygodniach zostają na koncie, jak w ADR 022. PWA zapisuje je przez `PATCH /api/auth/me`, aplikacja operacją `profile.setWeeklyGoals` (także offline). Żądanie dalej niesie całą listę, więc kontrakt się nie zmienia.
- Serwer scala żądanie z tym, co ma (`mergeWeeklyGoals`, obie ścieżki zapisu):
  - Ostatni wpis żądania (bieżący tydzień, jedyny, który klient zmienia) wygrywa dla swojego tygodnia.
  - Wcześniejsze tygodnie zachowują cele z serwera.
  - Tygodnie, których serwer nie ma, przychodzą z żądania, na przykład cele przeniesione z urządzenia.
  - Tygodnie po ostatnim wpisie żądania odpadają.

## Rozważana alternatywa

- Zostawić zastępowanie (ADR 022): proste, ale bez śladu gubi minione tygodnie drugiego klienta.
- Wysyłać tylko bieżący tydzień: czystsze, ale zmienia kontrakt, którego używają zainstalowane wersje aplikacji, a przeniesienie celów z urządzenia i tak potrzebuje całej listy.

## Konsekwencje

- Minionego tygodnia nie da się już zmienić przez te ścieżki. Żaden klient tego nie oferuje.
- Dwie zmiany tego samego bieżącego tygodnia dalej zostawiają ostatnią.
- **Zabezpieczenie:** `backend/src/modules/user/weeklyGoals.test.ts`, `backend/src/modules/sync/weekly-goals.itest.ts` („an app copy older than the PWA's keeps the PWA's past week”).
