---
paths: [shared/parity/planTime.json, frontend/src/utils/planTime.ts, mobile/src/domain/planTime.ts, frontend/src/features/workouts/components/TodayPlan.tsx, mobile/src/features/workouts/TodayPlan.tsx, frontend/src/features/plans/components/PlanWorkspace.tsx, frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx, mobile/src/features/stats/StatsExerciseScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 126 — Start and an Exercise Say Roughly How Long They Take

Refines ADR 095 (point 5, the time of a day in the planner).

## Context

The owner wants to know before a workout how long it takes, and at an exercise how long it usually takes (#612). Only the computer planner had an estimate: the number of sets times the user's median time of a set, or 3 minutes. It gave a day of curls as much time as a day of squats and ignored supersets.

## Decision

1. **General times, rest included:** 3 minutes for a set of a multi-joint exercise, 2 minutes for a single-joint one, times the user's planned sets (#304). They are an assumption, not a study result (`docs/research/plan-building.md`).
2. **A superset shares one rest:** a round of the pair takes the longer of the two times plus 45 seconds for the set done without a rest.
3. **The user's own pace scales a workout.** Each of the last 20 usable workouts is compared with the general time of what was done in it; the median counts from three such workouts. A single exercise stays at the general time, because it says how long the exercise usually takes.
4. **Where:** the small line under today's day ("6 ćwiczeń · ok. 50 min"), so also in "Trenuj", and a small line under the name in the exercise's details ("ok. 9 min · 3 serie"). The planner uses the same function. A day without exercises shows nothing.
5. **Never during a workout**, neither the time left nor the estimate (owner).
6. **Always "ok."**, a workout to 5 minutes, written like every other duration (#478).

## Alternatives considered

- Keeping one time per set for every exercise: simpler, but wrong for a day of only heavy or only light exercises.
- Scaling a single exercise by the pace too: the owner asked for the generally accepted time there.

## Consequences

- The sum of the exercises' times can differ from the time of the day once the pace is known.
- Times in the planner change a little for the same plan.
- Counted on the device; no change in the backend, database or sync. Exercises done for time (#591) can bring their own seconds into `setSeconds`.
- **Guardrail:** `shared/parity/planTime.json`; `HomeScreen.test.tsx` in both clients; `PlanWorkspace.test.tsx` compares the planner with Start.

---

<!-- PL -->

# ADR 126 — Start i ćwiczenie mówią, ile mniej więcej zajmą

Doprecyzowuje ADR 095 (punkt 5, czas dnia w planerze).

## Kontekst

Właściciel chce wiedzieć przed treningiem, ile on zajmie, a przy ćwiczeniu, ile zwykle trwa (#612). Szacunek był tylko w planerze na komputerze: liczba serii razy mediana czasu serii użytkownika albo 3 minuty. Dzień samych uginań dostawał tyle samo czasu co dzień przysiadów, a superserie się nie liczyły.

## Decyzja

1. **Ogólne czasy razem z przerwą:** 3 minuty na serię ćwiczenia wielostawowego, 2 minuty na serię izolowanego, razy zaplanowane serie użytkownika (#304). To założenie, a nie wynik badań (`docs/research/plan-building.md`).
2. **Superseria ma jedną wspólną przerwę:** runda pary trwa tyle, co dłuższy z dwóch czasów, plus 45 sekund na serię zrobioną bez przerwy.
3. **Tempo użytkownika skaluje trening.** Każdy z ostatnich 20 pasujących treningów porównujemy z ogólnym czasem tego, co w nim zrobiono; mediana liczy się od trzech takich treningów. Pojedyncze ćwiczenie zostaje przy czasie ogólnym, bo mówi, ile takie ćwiczenie zwykle trwa.
4. **Gdzie:** w małej linii pod dzisiejszym dniem („6 ćwiczeń · ok. 50 min”), więc też w „Trenuj”, i w małej linii pod nazwą w szczegółach ćwiczenia („ok. 9 min · 3 serie”). Planer używa tej samej funkcji. Dzień bez ćwiczeń nie pokazuje nic.
5. **Nigdy w trakcie treningu**, ani ile zostało, ani szacunku (właściciel).
6. **Zawsze „ok.”**, trening do 5 minut, zapisany jak każdy inny czas (#478).

## Rozważone alternatywy

- Jeden czas serii dla każdego ćwiczenia: prościej, ale źle dla dnia samych ciężkich albo samych lekkich ćwiczeń.
- Skalowanie tempem także pojedynczego ćwiczenia: właściciel prosił tam o ogólnie przyjęty czas.

## Konsekwencje

- Suma czasów ćwiczeń może się różnić od czasu dnia, gdy znamy już tempo.
- Czasy w planerze trochę się zmieniają dla tego samego planu.
- Liczone na urządzeniu; bez zmian w backendzie, bazie i synchronizacji. Ćwiczenia na czas (#591) mogą podać własne sekundy w `setSeconds`.
- **Zabezpieczenie:** `shared/parity/planTime.json`; `HomeScreen.test.tsx` w obu klientach; `PlanWorkspace.test.tsx` porównuje planer ze Startem.
