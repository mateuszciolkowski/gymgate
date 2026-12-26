---
paths: [frontend/src/features/workouts/components/PlanMatchCard.tsx, frontend/src/components/app/Tour.tsx, frontend/src/components/app/useTour.ts, frontend/src/utils/planMatch.ts, frontend/src/utils/tour.ts, mobile/src/features/workouts/PlanMatchCard.tsx, mobile/src/features/tour/TourGuide.tsx, mobile/src/features/tour/TourOverlay.tsx, mobile/src/ui/navigation/tourTargets.ts, mobile/src/domain/planMatch.ts, mobile/src/domain/tour.ts, shared/parity/planMatch.json, shared/parity/tour.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-100 – A Short Survey Picks the Plan; a Guide Points at the Buttons up to the First Workout

## Context

A new user got one card on Start, "Zacznij z gotowego planu", with only FBW in it, and nothing explained what to do next. The owner wants a survey that picks one of the six built-in plans (ADR 099) and a tutorial that can be skipped, both simple.

## Decision

1. **The survey replaces the starter card** in both clients, for anyone without an own plan, also with workouts done. One question at a time, one tap per answer: women's or men's, experience, days, focus (glutes for women, muscle or strength for men). Everyone gets all four (owner), and the days decide first. "Wstecz" keeps the answers; every question but the first can be skipped.
2. **It proposes one plan and a second one**, with the week and one sentence why. One day is on the screen at a time, with every exercise in its own row with its photo; the day is picked in a strip above. The rule is a pure function, `matchPlans`.
3. **"Wybieram ten plan" copies the whole plan as the user's own** and makes it active (ADR 058, 076). It does not start a workout, which changes the one-tap start of ADR 058.
4. **A guide lights up the button to press next**, with a title and one short line. The lit button works as always, and pressing it ends the step. First the tabs one by one (Plany, Ćwiczenia, Historia, back to Start), where only the lit one can be pressed. Then, when the moment comes: the survey, "Rozpocznij trening", adding exercises, the first set, "Zakończ trening". The bubble has two buttons: "Dalej" goes on and "Pomiń samouczek" ends all of it. "Dalej" never saves anything for the user.
5. **It can be run again at any time from the section "Samouczek" in Ustawienia**, one tutorial at a time: "Poznaj aplikację" (the tabs), "Plany" (a ready or an own plan), "Pierwszy trening" (from "Trenuj" to the first set). By itself it never shows to someone with a finished workout. What was seen is kept on the device, per account; the backend does not change.
6. **A button is marked where it is drawn** (`data-tour` in the PWA, `tourTarget` in the app). A step whose button is not on the screen shows nothing, so a changed screen hides a step instead of blocking the user.

## Alternative considered

- Slides at the first launch: easy to tap through and forgotten before the first workout.
- A card "Pierwsze kroki" on Start with steps that tick themselves: built first, but it only describes the buttons. The owner asked for a guide that shows them.

## Consequences

- A built-in plan with a new name must be added to `planMatch.ts`, or the survey never proposes it.
- On a second device a user who has not finished a workout sees the guide again.
- **Guardrail:** fixtures `planMatch.json` and `tour.json`, `PlanMatchCard.test.tsx` in both clients, `Tour.test.tsx` (PWA) and `tour.test.tsx` (app).

---

<!-- PL -->

# ADR-100 – Krótka ankieta dobiera plan, a przewodnik pokazuje przyciski aż do pierwszego treningu

## Kontekst

Nowa osoba dostawała na Starcie jedną kartę „Zacznij z gotowego planu”, w której było tylko FBW, i nic nie tłumaczyło, co dalej. Właściciel chce ankiety, która dobiera jeden z sześciu gotowych planów (ADR 099), i samouczka, który można pominąć. Oba mają być proste.

## Decyzja

1. **Ankieta zastępuje kartę startową** w obu klientach, dla każdego bez własnego planu, także z treningami na koncie. Jedno pytanie naraz, jedno dotknięcie na odpowiedź: damski czy męski, staż, dni, cel (pośladki w planie damskim, mięśnie albo siła w męskim). Każdy dostaje wszystkie cztery (właściciel), a najpierw decydują dni. „Wstecz” zachowuje odpowiedzi; każde pytanie poza pierwszym można pominąć.
2. **Proponuje jeden plan i drugi do wyboru**, z liczbą dni i jednym zdaniem dlaczego. Na ekranie jest jeden dzień naraz, a każde ćwiczenie ma swój wiersz ze zdjęciem; dzień wybiera się w pasku nad listą. Reguła to czysta funkcja `matchPlans`.
3. **„Wybieram ten plan” kopiuje cały plan jako własny** i ustawia go jako aktywny (ADR 058, 076). Nie zaczyna treningu, co zmienia start jednym dotknięciem z ADR 058.
4. **Przewodnik podświetla przycisk, który trzeba teraz wcisnąć**, z tytułem i jednym krótkim zdaniem. Podświetlony przycisk działa jak zawsze, a wciśnięcie kończy krok. Najpierw zakładki po kolei (Plany, Ćwiczenia, Historia, powrót na Start) i wtedy da się wcisnąć tylko podświetloną. Potem, we właściwej chwili: ankieta, „Rozpocznij trening”, dodanie ćwiczeń, pierwsza seria, „Zakończ trening”. W dymku są dwa przyciski: „Dalej” idzie dalej, a „Pomiń samouczek” kończy całość. „Dalej” nigdy niczego nie zapisuje za użytkownika.
5. **Można go włączyć w każdej chwili z sekcji „Samouczek” w Ustawieniach**, po jednym temacie: „Poznaj aplikację” (zakładki), „Plany” (gotowy albo własny plan), „Pierwszy trening” (od „Trenuj” do pierwszej serii). Sam z siebie nigdy nie pokazuje się osobie z zakończonym treningiem. To, co już było, zapisuje się na urządzeniu, osobno dla konta; backend się nie zmienia.
6. **Przycisk oznacza się tam, gdzie jest rysowany** (`data-tour` w PWA, `tourTarget` w apce). Krok, którego przycisku nie ma na ekranie, nic nie pokazuje, więc zmiana ekranu chowa krok, zamiast blokować użytkownika.

## Rozważona alternatywa

- Plansze przy pierwszym uruchomieniu: łatwo je przeklikać i zapomnieć przed pierwszym treningiem.
- Karta „Pierwsze kroki” na Starcie z krokami, które same się odhaczają: powstała jako pierwsza, ale tylko opisuje przyciski. Właściciel poprosił o przewodnik, który je pokazuje.

## Konsekwencje

- Gotowy plan o nowej nazwie trzeba dopisać w `planMatch.ts`, inaczej ankieta nigdy go nie zaproponuje.
- Na drugim urządzeniu osoba bez zakończonego treningu zobaczy przewodnik jeszcze raz.
- **Zabezpieczenie:** fixture'y `planMatch.json` i `tour.json`, `PlanMatchCard.test.tsx` w obu klientach, `Tour.test.tsx` (PWA) i `tour.test.tsx` (apka).
