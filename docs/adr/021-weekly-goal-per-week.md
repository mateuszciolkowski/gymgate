---
paths: [frontend/src/utils/weeklyStreak.ts, mobile/src/domain/weeklyStreak.ts, shared/parity/weeklyStreak.json, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/progressionStore.ts, frontend/src/features/stats/components/StreakButton.tsx, mobile/src/features/stats/StreakButton.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-13
---

# ADR-021 – Each Week Is Judged by the Goal It Had

## Context

ADR 013 keeps one weekly goal, so changing it re-evaluates every past week. On 2026-12-13 the owner asked that a user who aimed for 3 workouts a week in January and 2 in March sees January judged by 3 and March by 2.

## Decision

- A goal change applies from the current week (ISO Monday-Sunday, device time zone). Earlier weeks keep the goal they had, both in the streak and in the timeline of weeks.
- The history is an ordered list of `{ week, goal }`, where `week` is the index of the first week the goal applies to. Two changes in one week leave only the last one.
- Weeks before the first recorded change use the goal that was set at that moment; older changes were never recorded.
- This supersedes one consequence of ADR 013 ("past weeks re-evaluated against the new goal"). The rest of ADR 013 stays.

## Alternative considered

- Let the user edit the goal of past weeks: more screens for a rare need.

## Consequences

- Lowering the goal no longer repairs a broken streak, and raising it no longer breaks an old one.
- The list is stored on the device under `gymgate-weekly-goal-history`, next to `gymgate-weekly-goal`.
- **Guardrail:** `shared/parity/weeklyStreak.json` (`goals` cases, `changeGoal`, `parseGoalHistory`) runs in both parity suites.

---

<!-- PL -->

# ADR-021 – Każdy tydzień ocenia cel, który wtedy obowiązywał

## Kontekst

ADR 013 trzyma jeden cel tygodniowy, więc jego zmiana ocenia od nowa wszystkie poprzednie tygodnie. 2026-12-13 właściciel poprosił, żeby użytkownik, który w styczniu zakładał 3 treningi w tygodniu, a w marcu 2, widział styczeń oceniony według 3, a marzec według 2.

## Decyzja

- Zmiana celu działa od bieżącego tygodnia (ISO poniedziałek–niedziela, strefa czasowa urządzenia). Wcześniejsze tygodnie zachowują swój cel, i w serii, i na osi tygodni.
- Historia to uporządkowana lista `{ week, goal }`, gdzie `week` to indeks pierwszego tygodnia, od którego cel obowiązuje. Po dwóch zmianach w jednym tygodniu zostaje tylko ostatnia.
- Tygodnie sprzed pierwszej zapisanej zmiany mają cel ustawiony w jej chwili; wcześniejsze zmiany nigdy nie były zapisywane.
- Zastępuje to jedną konsekwencję ADR 013 („poprzednie tygodnie ocenione według nowego celu”). Reszta ADR 013 zostaje.

## Rozważana alternatywa

- Edycja celu minionych tygodni przez użytkownika: dodatkowe ekrany dla rzadkiej potrzeby.

## Konsekwencje

- Obniżenie celu nie naprawia już przerwanej serii, a podniesienie nie przerywa dawnej.
- Lista jest zapisana na urządzeniu pod kluczem `gymgate-weekly-goal-history`, obok `gymgate-weekly-goal`.
- **Zabezpieczenie:** `shared/parity/weeklyStreak.json` (przypadki `goals`, `changeGoal`, `parseGoalHistory`) działa w obu zestawach parytetu.
