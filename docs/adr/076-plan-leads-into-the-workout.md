---
paths: [frontend/src/features/plans/startFromPlan.ts, mobile/src/features/workouts/startFromPlan.ts, frontend/src/features/workouts/components/TodayPlan.tsx, mobile/src/features/workouts/TodayPlan.tsx, frontend/src/features/workouts/components/workout-detail/ActiveWorkoutBar.tsx, mobile/src/features/workouts/ActiveWorkoutBar.tsx, frontend/src/features/workouts/components/workout-detail/SetEditor.tsx, mobile/src/features/workouts/SetEditor.tsx, frontend/src/features/workouts/components/workout-detail/restTimerStore.ts, mobile/src/features/workouts/restTimerStore.ts, shared/parity/nextExercise.json, shared/parity/setStep.json, shared/parity/restTimer.json, shared/parity/starterPlans.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-22
---

# ADR-076 – The Plan Leads Into the Workout, With Fewer Taps

Supersedes in part: [ADR 073](073-one-clear-start.md) (how "Nowy trening" and the plan card show the days), [ADR 067](067-active-plan.md) (the row of every day on Start), [ADR 058](058-built-in-plans-are-templates.md) (a starter plan copied one day only) and [ADR 047](047-three-set-choices-no-default.md) (the empty weight of "Wpisz sam").

## Context

A walk through both clients (December 2026) showed that logging a set is fast, but the way "choose a plan, train, come back for the second workout" breaks. A starter plan gave the user one day out of three, a workout from a plan started empty, every exercise had to be opened by hand, the timer and the plan banner took half of a small screen, and "Wpisz sam" then "+2,5" gave 2.5 kg instead of last time's weight plus 2.5. The owner approved mockups of stages 1 and 2 and the timer offer, on the condition that the offer does not come back. The owner rejected picking several exercises at once.

## Decision

1. **One hero for the recommended day.** Start and "Nowy trening" show "Dziś: <day>" with the only filled button; the other days are below. The plan card has one full-width start button, and small ones at the days.
2. **A starter plan is copied whole**, every day of it, and becomes the active plan when none is.
3. **A workout from a plan starts with its exercises in it**, supersets paired as in the plan. The "Kolejne z planu" banner shows only when something is missing.
4. **The next unfinished exercise opens by itself**: at the start, on coming back, and after the planned number of sets. A card opened by hand stays open. After the last one nothing opens.
5. **One bar** holds the way back, the progress, the timer and "Więcej" (plan list, notes, details, delete). "Zakończ trening" is quiet until every exercise is done.
6. **"Wpisz sam" hints the last weight in grey** and −/+ count from it. The field stays empty: a set without a typed or stepped weight is never saved with the hint.
7. **A set is deleted from its editor** or with the swipe. The bin beside the pencil is gone, because their touch areas overlapped.
8. **The rest timer is offered once per device**, after a set, only while it is off. It is a bar above the actions, not a dialog. Showing it already counts as the one time; it goes away with an answer, with the next set or on leaving the workout. Settings still hold the switch.
9. **An unread carry-over note comes back.** Removing an exercise from a workout in progress, or that workout, puts the note shown on it back as pending, because the note is now used up at the start and not when the exercise is chosen.

## Alternatives considered

- Offering the timer again after some weeks: that is the nagging the owner asked to avoid.
- The last weight filled in as a value: one tap would save a weight nobody confirmed (ADR 047).
- Creating the exercises on the server from the plan id: installed app builds and offline starts would behave differently.

## Consequences

- The PWA sends one request per exercise at the start, through the offline queue; the contract does not change.
- Finishing with exercises not done goes through the existing "Ćwiczenia bez serii" sheet more often.
- **Guardrail:** the fixtures in `shared/parity/` named above, `WorkoutFlow.test.tsx` and `workoutFlow.test.tsx`, `startFromPlan.test.ts` in both clients.

<!-- PL -->

# ADR-076 – Plan prowadzi do treningu, mniej stuknięć

Częściowo zastępuje: [ADR 073](073-one-clear-start.md) (jak „Nowy trening” i karta planu pokazują dni), [ADR 067](067-active-plan.md) (wiersz każdego dnia na Starcie), [ADR 058](058-built-in-plans-are-templates.md) (plan startowy kopiował tylko jeden dzień) i [ADR 047](047-three-set-choices-no-default.md) (pusty ciężar w „Wpisz sam”).

## Kontekst

Przejście przez oba klienty (grudzień 2026) pokazało, że zapis serii jest szybki, ale droga „wybieram plan, trenuję, wracam na drugi trening” się rwie. Plan startowy dawał jeden dzień z trzech, trening z planu zaczynał się pusty, każde ćwiczenie trzeba było otwierać ręcznie, zegar i baner planu zajmowały pół małego ekranu, a „Wpisz sam” i „+2,5” dawało 2,5 kg zamiast ostatniego ciężaru plus 2,5. Właściciel zatwierdził makiety etapów 1 i 2 oraz propozycję timera, pod warunkiem że nie będzie wracać. Wybór kilku ćwiczeń naraz odrzucił.

## Decyzja

1. **Jedna główna karta zalecanego dnia.** Start i „Nowy trening” pokazują „Dziś: <dzień>” z jedynym wypełnionym przyciskiem; pozostałe dni są niżej. Karta planu ma jeden przycisk startu na całą szerokość i małe przy dniach.
2. **Plan startowy kopiuje się w całości**, ze wszystkimi dniami, i staje się aktywnym planem, gdy żadnego nie ma.
3. **Trening z planu zaczyna się z ćwiczeniami**, superserie są połączone jak w planie. Baner „Kolejne z planu” pokazuje się tylko, gdy czegoś brakuje.
4. **Następne niezrobione ćwiczenie otwiera się samo**: na starcie, po powrocie i po zaplanowanej liczbie serii. Karta otwarta ręcznie zostaje otwarta. Po ostatnim nic się nie otwiera.
5. **Jeden pasek** ma powrót, postęp, zegar i „Więcej” (lista planu, notatki, szczegóły, usuwanie). „Zakończ trening” jest wyciszony, dopóki nie wszystko jest zrobione.
6. **„Wpisz sam” podpowiada na szaro ostatni ciężar**, a −/+ liczą od niego. Pole zostaje puste: seria bez wpisanego lub ustawionego przyciskiem ciężaru nigdy nie zapisze się z podpowiedzią.
7. **Serię usuwa się w jej edytorze** albo przesunięciem. Kosz obok ołówka zniknął, bo ich pola dotyku nachodziły na siebie.
8. **Timer przerwy proponujemy raz na urządzenie**, po serii i tylko gdy jest wyłączony. To pasek nad akcjami, nie okno. Samo pokazanie liczy się jako ten jeden raz; pasek znika po odpowiedzi, po następnej serii albo po wyjściu z treningu. Przełącznik zostaje w ustawieniach.
9. **Niewykorzystana notatka wraca.** Usunięcie ćwiczenia z trwającego treningu albo tego treningu odkłada pokazaną na nim notatkę z powrotem, bo notatka zużywa się teraz na starcie, a nie przy wyborze ćwiczenia.

## Rozważane alternatywy

- Ponowna propozycja timera po kilku tygodniach: to właśnie natręctwo, którego właściciel nie chce.
- Ostatni ciężar wpisany jako wartość: jedno dotknięcie zapisałoby ciężar, którego nikt nie potwierdził (ADR 047).
- Tworzenie ćwiczeń na serwerze z identyfikatora planu: zainstalowane wersje aplikacji i start offline działałyby inaczej.

## Konsekwencje

- PWA wysyła na starcie jedno żądanie na ćwiczenie, przez kolejkę offline; kontrakt się nie zmienia.
- Zakończenie z niezrobionymi ćwiczeniami częściej przechodzi przez istniejące okno „Ćwiczenia bez serii”.
- **Zabezpieczenie:** wymienione wyżej fixture w `shared/parity/`, `WorkoutFlow.test.tsx` i `workoutFlow.test.tsx`, `startFromPlan.test.ts` w obu klientach.
