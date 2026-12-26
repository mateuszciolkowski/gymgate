---
paths: [frontend/src/features/workouts/components/PlanMatchCard.tsx, frontend/src/features/workouts/components/FirstStepsCard.tsx, frontend/src/features/workouts/useFirstSteps.ts, frontend/src/utils/planMatch.ts, frontend/src/utils/firstSteps.ts, mobile/src/features/workouts/PlanMatchCard.tsx, mobile/src/features/workouts/FirstStepsCard.tsx, mobile/src/features/workouts/useFirstSteps.ts, mobile/src/domain/planMatch.ts, mobile/src/domain/firstSteps.ts, shared/parity/planMatch.json, shared/parity/firstSteps.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-100 – A Short Survey Picks the Plan; "Pierwsze kroki" Leads Through the First Workout

## Context

A new user got one card on Start, "Zacznij z gotowego planu", with only FBW in it, and nothing explained what to do next. The owner wants a survey that picks one of the six built-in plans (ADR 099) and a tutorial that can be skipped, both simple.

## Decision

1. **The survey replaces the starter card** in both clients, for anyone without an own plan, also with workouts done. One question at a time, one tap per answer: women's or men's, experience, days (experienced only), focus (women only). "Wstecz" keeps the answers; every question but the first can be skipped.
2. **It proposes one plan and a second one**, with the week, one sentence why and the exercises of each day. The rule is a pure function, `matchPlans`.
3. **"Wybieram ten plan" copies the whole plan as the user's own** and makes it active (ADR 058, 076). It does not start a workout, which changes the one-tap start of ADR 058.
4. **"Pierwsze kroki"** is a card on Start with four steps (plan, start, first set, finish) that tick themselves from the user's real data. The current step is also said on the workout screen. One step or all of it can be skipped.
5. **It is gone after the first finished workout** and never appears for someone who has one. Skipped steps are kept on the device, per account; the backend does not change.

## Alternative considered

- Slides at the first launch: easy to tap through and forgotten before the first workout.
- Bubbles pointing at buttons: costly in two clients and broken by every change of a screen.

## Consequences

- A built-in plan with a new name must be added to `planMatch.ts`, or the survey never proposes it.
- On a second device a user who has not finished a workout sees skipped steps again.
- **Guardrail:** fixtures `planMatch.json` and `firstSteps.json`, `PlanMatchCard.test.tsx` and `HomeScreen.test.tsx` in both clients.

---

<!-- PL -->

# ADR-100 – Krótka ankieta dobiera plan, a „Pierwsze kroki” prowadzą przez pierwszy trening

## Kontekst

Nowa osoba dostawała na Starcie jedną kartę „Zacznij z gotowego planu”, w której było tylko FBW, i nic nie tłumaczyło, co dalej. Właściciel chce ankiety, która dobiera jeden z sześciu gotowych planów (ADR 099), i samouczka, który można pominąć. Oba mają być proste.

## Decyzja

1. **Ankieta zastępuje kartę startową** w obu klientach, dla każdego bez własnego planu, także z treningami na koncie. Jedno pytanie naraz, jedno dotknięcie na odpowiedź: damski czy męski, staż, dni (tylko z doświadczeniem), cel (tylko plan damski). „Wstecz” zachowuje odpowiedzi; każde pytanie poza pierwszym można pominąć.
2. **Proponuje jeden plan i drugi do wyboru**, z liczbą dni, jednym zdaniem dlaczego i ćwiczeniami każdego dnia. Reguła to czysta funkcja `matchPlans`.
3. **„Wybieram ten plan” kopiuje cały plan jako własny** i ustawia go jako aktywny (ADR 058, 076). Nie zaczyna treningu, co zmienia start jednym dotknięciem z ADR 058.
4. **„Pierwsze kroki”** to karta na Starcie z czterema krokami (plan, start, pierwsza seria, zakończenie), które odhaczają się same z prawdziwych danych. Bieżący krok jest też podpowiedziany na ekranie treningu. Można pominąć jeden krok albo całość.
5. **Znika po pierwszym zakończonym treningu** i nigdy nie pokazuje się komuś, kto taki ma. Pominięte kroki zapisują się na urządzeniu, osobno dla konta; backend się nie zmienia.

## Rozważona alternatywa

- Plansze przy pierwszym uruchomieniu: łatwo je przeklikać i zapomnieć przed pierwszym treningiem.
- Dymki przy przyciskach: drogie w dwóch klientach i psute przez każdą zmianę ekranu.

## Konsekwencje

- Gotowy plan o nowej nazwie trzeba dopisać w `planMatch.ts`, inaczej ankieta nigdy go nie zaproponuje.
- Na drugim urządzeniu osoba bez zakończonego treningu zobaczy pominięte kroki jeszcze raz.
- **Zabezpieczenie:** fixture'y `planMatch.json` i `firstSteps.json`, `PlanMatchCard.test.tsx` i `HomeScreen.test.tsx` w obu klientach.
