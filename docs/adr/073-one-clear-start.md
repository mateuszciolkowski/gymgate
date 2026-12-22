---
paths: [frontend/src/features/workouts/components/WorkoutFormModal.tsx, frontend/src/features/workouts/components/HomeScreen.tsx, frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/features/workouts/NewWorkoutSheet.tsx, mobile/src/features/workouts/HomeScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, shared/parity/planDays.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-073 – One Clear Way to Start: the Active Plan First, One Primary Button

## Context

The owner asked (21.12.2026) for a simpler, more intuitive interface. A walk through the PWA showed that the big "Trenuj" button hid the active plan under "Pozostałe plany", that Start and the plan card showed three or four equally strong green buttons, that "Aktywny" looked like an action although it is a state, and that Start without an active plan only told the user to go to Plany.

## Decision

1. **"Nowy trening"** lists the active plan's days first (`startDays`: the rotation, then extra days), the next one marked "Zalecany dziś", then "Pusty trening", favourites and the rest. A day of the active plan is not repeated below.
2. **One primary button.** On Start only the recommended day's "Zacznij" is filled. On the plan card "Rozpocznij trening" of a day is secondary; a one-day plan keeps its primary button.
3. **"✓ Aktywny"** is an outlined state in the accent colour, beside "✎ Edytuj plan" of the same size (ADR 070). A tap still clears it.
4. **Start without an active plan** has the button "Wybierz plan", which opens Plany.

## Alternative considered

- "Trenuj" starting the recommended day at once: an accidental tap would create a workout, and another day or an empty workout would need a second path.

## Consequences

- The next workout is two taps from any tab.
- **Guardrail:** `shared/parity/planDays.json` (`startDays`), and the sheet, Start and plan tests in both clients.

<!-- PL -->

# ADR-073 – Jeden jasny sposób na start: najpierw aktywny plan, jeden główny przycisk

## Kontekst

Właściciel poprosił (21.12.2026) o prostszy i bardziej intuicyjny interfejs. Przejście przez PWA pokazało, że duży przycisk „Trenuj” chował aktywny plan pod „Pozostałe plany”, Start i karta planu miały po trzy, cztery równie mocne zielone przyciski, „Aktywny” wyglądał jak akcja, choć jest stanem, a Start bez aktywnego planu tylko kazał iść do Planów.

## Decyzja

1. **„Nowy trening”** pokazuje najpierw dni aktywnego planu (`startDays`: kolejka, potem dni dodatkowe), następny z napisem „Zalecany dziś”, dalej „Pusty trening”, ulubione i resztę. Dzień aktywnego planu nie powtarza się niżej.
2. **Jeden główny przycisk.** Na Starcie wypełnione jest tylko „Zacznij” zalecanego dnia. Na karcie planu „Rozpocznij trening” przy dniu jest drugorzędne; plan jednodniowy zachowuje główny przycisk.
3. **„✓ Aktywny”** to obrysowany stan w kolorze akcentu, obok „✎ Edytuj plan” tej samej wielkości (ADR 070). Dotknięcie nadal go zdejmuje.
4. **Start bez aktywnego planu** ma przycisk „Wybierz plan”, który otwiera Plany.

## Rozważana alternatywa

- „Trenuj” od razu zaczyna zalecany dzień: przypadkowe dotknięcie tworzyłoby trening, a inny dzień albo pusty trening wymagałby drugiej drogi.

## Konsekwencje

- Następny trening jest dwa dotknięcia od każdej zakładki.
- **Zabezpieczenie:** `shared/parity/planDays.json` (`startDays`) oraz testy arkusza, Startu i planów w obu klientach.
