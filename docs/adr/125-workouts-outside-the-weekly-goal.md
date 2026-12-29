---
paths: [backend/prisma/migrations/20261229120000_add_outside_goal/migration.sql, backend/src/modules/plan/plan.repository.ts, frontend/src/utils/weeklyStreak.ts, mobile/src/domain/weeklyStreak.ts, frontend/src/utils/summaryStats.ts, mobile/src/domain/summaryStats.ts, frontend/src/utils/historyFilter.ts, mobile/src/domain/historyFilter.ts, frontend/src/utils/planShelf.ts, mobile/src/domain/planShelf.ts, frontend/src/features/workouts/components/OtherWorkouts.tsx, mobile/src/features/workouts/OtherWorkouts.tsx, shared/parity/weeklyStreak.json, shared/parity/planShelf.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 125 — A Workout Can Be Outside the Weekly Goal, and the User Says Which

Partly supersedes ADR 013 and 093 (which workouts a week counts), 058 and 076 (a copy becomes the active plan when none is) and 112 (what Start shows).

## Context

The owner wants a prepared workout beside the main plan, such as a quick one for the abs, done whenever there is time (#611). For one person it is an extra, for another a normal workout twice a week, so the app cannot guess whether it counts. An extra day of a plan (ADR 070) is something else: it belongs to that plan.

## Decision

1. **The user decides, on the plan.** The switch "Licz do celu tygodnia", on by default, is in the plan's "⋯" menu and in "Dodaj do moich planów". A plan with days has one value for all its days; the server writes it to all of them, and a day added later takes it.
2. **A workout takes the value when it starts and keeps it.** A later change of the plan touches only new workouts. A workout without a plan counts. Any workout can be switched in "Szczegóły treningu" and by a quiet line of the summary. The app never asks.
3. **Off changes only three things:** the weekly goal, the week streak and the coach's week count. Records, progress, suggestions, charts, the year, the number of workouts in a month and "Trening zrobiony" on Start (ADR 098) count every workout.
4. **Stored as `outsideGoal`, default false,** on `workout_plans` and `workouts`. Omitted on an update means unchanged; omitted when a workout is created, the server takes the plan's value, so older app builds save correctly.
5. **"poza celem" in grey** stands in the details line of such a plan and workout.
6. **An active plan may be outside the goal**; the switch then says that its workouts will not fill the week. A copy made with the switch off does not become active by itself.
7. **"Inne treningi"** are at most three quiet rows under the active plan on Start and in "Trenuj": plans outside the goal first, then favourites, one row per plan with the day whose turn it is. Without such plans there is no section, so most people see no change. It is not shown after today's workout (ADR 098) or during one.

## Alternatives considered

- Counting by the kind or length of a workout: a guess, wrong for someone.
- A question after each workout: one tap more for everybody, for a rare case.
- Changing old workouts with the plan: past weeks and the streak would move by themselves.

## Consequences

- Statystyki can say "3 treningi" this month while the week says "2 z 3"; the grey mark explains it.
- In the PWA the plan's switch needs the internet, like every plan change; the switch of a workout works offline.
- **Guardrail:** `outsideGoal` cases in `shared/parity/weeklyStreak.json`, `summaryStats.json`, `historyFilter.json` and `planShelf.json`; `outsideGoal.itest.ts` in the backend.

---

<!-- PL -->

# ADR 125 — Trening może być poza celem tygodnia, a decyduje o tym użytkownik

Częściowo zastępuje ADR 013 i 093 (które treningi liczy tydzień), 058 i 076 (kopia staje się aktywnym planem, gdy żadnego nie ma) oraz 112 (co pokazuje Start).

## Kontekst

Właściciel chce mieć obok głównego planu przygotowany trening, na przykład szybki na brzuch, robiony wtedy, gdy jest czas (#611). Dla jednej osoby to dodatek, dla innej normalny trening dwa razy w tygodniu, więc aplikacja nie może zgadywać, czy się liczy. Dzień dodatkowy planu (ADR 070) to coś innego: należy do tego planu.

## Decyzja

1. **Decyduje użytkownik, na planie.** Przełącznik „Licz do celu tygodnia”, domyślnie włączony, jest w menu „⋯” planu i w oknie „Dodaj do moich planów”. Plan z dniami ma jedną wartość dla wszystkich dni; serwer zapisuje ją w każdym, a dzień dodany później ją przejmuje.
2. **Trening bierze wartość na starcie i ją zachowuje.** Późniejsza zmiana planu dotyczy tylko nowych treningów. Trening bez planu się liczy. Każdy trening można przełączyć w „Szczegółach treningu” i cichą linią w podsumowaniu. Aplikacja nigdy o to nie pyta.
3. **Wyłączenie zmienia tylko trzy rzeczy:** cel tygodnia, serię tygodni i liczbę treningów w tygodniu u trenera. Rekordy, progres, podpowiedzi, wykresy, rok, liczba treningów w miesiącu i „Trening zrobiony” na Starcie (ADR 098) liczą każdy trening.
4. **Zapisane jako `outsideGoal`, domyślnie false,** w `workout_plans` i `workouts`. Pominięte przy zmianie znaczy bez zmian; pominięte przy tworzeniu treningu serwer bierze z planu, więc starsze wersje aplikacji zapisują poprawnie.
5. **Szary napis „poza celem”** stoi w linii szczegółów takiego planu i treningu.
6. **Aktywny plan może być poza celem**; przełącznik mówi wtedy, że treningi z niego nie zaliczą tygodnia. Kopia zrobiona z wyłączonym przełącznikiem nie staje się sama aktywna.
7. **„Inne treningi”** to najwyżej trzy ciche wiersze pod aktywnym planem na Starcie i w „Trenuj”: najpierw plany poza celem, potem ulubione, jeden wiersz na plan, z dniem, na który wypada kolej. Bez takich planów sekcji nie ma, więc większość osób nie widzi zmiany. Nie ma jej po dzisiejszym treningu (ADR 098) ani w jego trakcie.

## Rozważone alternatywy

- Liczenie według rodzaju albo długości treningu: zgadywanie, dla kogoś zawsze błędne.
- Pytanie po każdym treningu: jedno dotknięcie więcej dla wszystkich, dla rzadkiego przypadku.
- Zmiana starych treningów razem z planem: minione tygodnie i seria zmieniałyby się same.

## Konsekwencje

- Statystyki mogą mówić „3 treningi” w tym miesiącu, a tydzień „2 z 3”; wyjaśnia to szary napis.
- W PWA przełącznik planu wymaga internetu, jak każda zmiana planu; przełącznik treningu działa offline.
- **Zabezpieczenie:** przypadki `outsideGoal` w `shared/parity/weeklyStreak.json`, `summaryStats.json`, `historyFilter.json` i `planShelf.json`; `outsideGoal.itest.ts` w backendzie.
