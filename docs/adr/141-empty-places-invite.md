---
paths: [frontend/src/components/ui/Invite.tsx, frontend/src/features/workouts/components/WorkoutFormModal.tsx, frontend/src/features/workouts/components/PlanMatchCard.tsx, frontend/src/features/workouts/components/TodayPlan.tsx, frontend/src/features/workouts/components/FirstWeekCard.tsx, frontend/src/features/workouts/components/PhotoStrip.tsx, frontend/src/features/workouts/components/workout-detail/FirstExercise.tsx, frontend/src/features/bodyWeight/components/FirstWeight.tsx, frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/ui/Invite.tsx, mobile/src/features/workouts/NewWorkoutSheet.tsx, mobile/src/features/workouts/PlanMatchCard.tsx, mobile/src/features/workouts/TodayPlan.tsx, mobile/src/features/workouts/FirstWeekCard.tsx, mobile/src/features/workouts/PhotoStrip.tsx, mobile/src/features/workouts/FirstExercise.tsx, mobile/src/features/bodyWeight/FirstWeight.tsx, mobile/src/features/plans/PlansScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 141 — An Empty Place Invites Instead of Saying What Is Missing

## Context

A new user met "Nie masz jeszcze planu", "Pusty trening", zeros and "Brak treningów" on almost every screen. These texts say what is missing and not what to do. The owner found them discouraging and chose new mockups.

## Decision

1. An empty place names what a tap gives and has one main button. The first contact with a plan also has an exercise photo, kept in the client.
2. "Nowy trening" without an own plan: "Dobierz plan" runs the survey in the same window, and afterwards the window shows the first day, ready to start. Below: "Wybierz gotowy plan" and "Trenuj bez planu".
3. "Pusty trening" is now "Trenuj bez planu" and stands last, after the plans. "Data i siłownia" is a line that says the day and the gym, with "Zmień".
4. Today's day shows photos of its exercises instead of muscle chips. The other days are rows with the number of exercises and the last date; "dodatkowy" is part of that line.
5. The survey card on Start is hidden for good with the X ("Nie proponuj planu").
6. Historia and Statystyki before the first finished workout show the week to fill, not zeros. "Ciężary na siłowniach" stays, because the guide points at it.
7. "Waga" without entries: the first weight is set right there. "Moje" plans without a plan: the survey, the ready plans and an own one.
8. An empty workout without a plan suggests up to four exercises added with one tap: the ones done most often, for a newcomer those most ready plans have.
9. A filter that hides every exercise has a button that shows them all. Seven days without a workout offer thirty.
10. Partly supersedes ADR 076 (the order and names in "Nowy trening"), ADR 067 and ADR 070 (the rows and the "Dodatkowy" mark on Start), ADR 100 and ADR 112 (the texts of the survey card, "Pomiń").

## Alternative considered

Only new texts in the old layout: cheaper, but the window still had three equal rows and nothing to look at. The survey opened from the window on Start: the user lost the place where they wanted to start a workout.

## Consequences

- Both clients carry two photos (about 640 px, WebP).
- The database, API and account data do not change.
- **Guardrail:** `WorkoutFormModal.test.tsx`, `FirstExercise.test.tsx`, `TrainingsScreen.test.tsx`, `bodyWeight.test.tsx` (PWA), `newWorkoutSheet.test.tsx`, `WorkoutItemCard.test.tsx`, `stats.test.tsx`, `plans.test.tsx`, `bodyWeight.test.tsx` (app).

<!-- PL -->

# ADR 141 — Puste miejsce zachęca, zamiast mówić, czego brakuje

## Kontekst

Nowa osoba widziała prawie na każdym ekranie „Nie masz jeszcze planu”, „Pusty trening”, zera i „Brak treningów”. Te teksty mówią, czego brakuje, a nie, co zrobić. Właściciel uznał je za mało zachęcające i wybrał nowe makiety.

## Decyzja

1. Puste miejsce mówi, co da dotknięcie, i ma jeden główny przycisk. Pierwsze spotkanie z planem ma też zdjęcie ćwiczenia, trzymane w kliencie.
2. „Nowy trening” bez własnego planu: „Dobierz plan” prowadzi ankietę w tym samym oknie, a potem okno pokazuje pierwszy dzień, gotowy do startu. Niżej „Wybierz gotowy plan” i „Trenuj bez planu”.
3. „Pusty trening” to teraz „Trenuj bez planu” i stoi na końcu, po planach. „Data i siłownia” to linijka, która mówi dzień i siłownię, z „Zmień”.
4. Dzisiejszy dzień pokazuje zdjęcia swoich ćwiczeń zamiast pastylek z partiami. Pozostałe dni to wiersze z liczbą ćwiczeń i ostatnią datą; „dodatkowy” jest częścią tej linijki.
5. Kartę ankiety na Starcie chowa na stałe X („Nie proponuj planu”).
6. Historia i Statystyki przed pierwszym ukończonym treningiem pokazują tydzień do zapełnienia, a nie zera. „Ciężary na siłowniach” zostają, bo wskazuje je przewodnik.
7. „Waga” bez wpisów: pierwszą wagę ustawia się od razu tam. „Moje” plany bez planu: ankieta, gotowe plany i własny.
8. Pusty trening bez planu podpowiada do czterech ćwiczeń dodawanych jednym dotknięciem: najczęściej robione, a nowej osobie te, które są w większości gotowych planów.
9. Filtr, który chowa wszystkie ćwiczenia, ma przycisk pokazujący wszystkie. Siedem dni bez treningu proponuje trzydzieści.
10. Częściowo zastępuje ADR 076 (kolejność i nazwy w „Nowy trening”), ADR 067 i ADR 070 (wiersze i znak „Dodatkowy” na Starcie), ADR 100 i ADR 112 (teksty karty ankiety, „Pomiń”).

## Rozważona alternatywa

Same nowe teksty w starym układzie: taniej, ale okno dalej miało trzy równe wiersze i nic do oglądania. Ankieta z okna otwierana na Starcie: użytkownik tracił miejsce, w którym chciał zacząć trening.

## Konsekwencje

- Oba klienty mają w sobie dwa zdjęcia (około 640 px, WebP).
- Baza, API i dane konta się nie zmieniają.
- **Guardrail:** `WorkoutFormModal.test.tsx`, `FirstExercise.test.tsx`, `TrainingsScreen.test.tsx`, `bodyWeight.test.tsx` (PWA), `newWorkoutSheet.test.tsx`, `WorkoutItemCard.test.tsx`, `stats.test.tsx`, `plans.test.tsx`, `bodyWeight.test.tsx` (apka).
