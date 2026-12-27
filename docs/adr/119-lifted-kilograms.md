---
paths: [shared/parity/liftedKg.json, frontend/src/utils/liftedKg.ts, mobile/src/domain/liftedKg.ts, frontend/src/utils/thingShapes.ts, mobile/src/domain/thingShapes.ts, frontend/src/components/lifted/LiftedScale.tsx, mobile/src/ui/LiftedScale.tsx, frontend/src/features/stats/components/LiftedButton.tsx, mobile/src/features/stats/LiftedButton.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 119 — Lifted Kilograms Behind a Quiet Button, on a Scale

Partly supersedes ADR 062 ("Volume and total kg lifted: rejected by the owner") and decision D-89.

## Context

On 18 and 20 December 2026 the owner had the sum of weight × reps removed, because a pull-up without load gives 0 kg. On 27 December he asked for it back as something fun (#598): how much was lifted, compared to an elephant or a truck, but not in the main view.

## Decision

1. **Where:** a quiet button in the summary of a finished workout ("Przerzucone 8 400 kg") and a quiet row under the numbers in Statystyki ("Ile to razem kilogramów?", since the beginning or this month). Nothing on the screen of a workout in progress, on Start or in the list of workouts.
2. **What it shows:** a scale with the kilograms on one pan and a thing on the other, from a washing machine (70 kg) to the Eiffel Tower. The heaviest thing outweighed comes first; a tap puts another one on, also the next one to beat ("Do autobusu brakuje 3 600 kg").
3. **What counts:** weight as typed × reps. Dumbbells are not doubled, because the app does not know which weight was typed. A body-weight exercise adds only its extra load. On an assisted pull-up the weight helps, so it does not count.
4. **Nothing to show without load:** at 0 kg neither button is there, which answers the reason for the earlier removal.

## Consequences

- Counted on the device from the saved sets; no change in the backend, database or sync.
- The sum is for fun: the suggestions and records do not use it.
- An assisted exercise is known by its name; an own exercise named otherwise counts.
- **Guardrail:** `shared/parity/liftedKg.json` in both parity suites; `WorkoutSummaryModal.test.tsx` and `LiftedButton.test.tsx` in both clients.

---

<!-- PL -->

# ADR 119 — Przerzucone kilogramy za dyskretnym przyciskiem, na wadze

Częściowo zastępuje ADR 062 („Objętość i łączne kilogramy: odrzucone przez właściciela”) i decyzję D-89.

## Kontekst

18 i 20 grudnia 2026 właściciel kazał usunąć sumę ciężar × powtórzenia, bo podciąganie bez obciążenia daje 0 kg. 27 grudnia poprosił o nią z powrotem jako coś dla zabawy (#598): ile przerzucono, w porównaniu do słonia albo tira, ale nie w głównym widoku.

## Decyzja

1. **Gdzie:** dyskretny przycisk w podsumowaniu zakończonego treningu („Przerzucone 8 400 kg”) i dyskretny wiersz pod liczbami w Statystykach („Ile to razem kilogramów?”, od początku albo ten miesiąc). Nic na ekranie treningu w toku, na Start ani na liście treningów.
2. **Co pokazuje:** wagę z kilogramami na jednej szalce i rzeczą na drugiej, od pralki (70 kg) po wieżę Eiffla. Najpierw najcięższa przeważona rzecz; stuknięcie kładzie inną, także następną do pokonania („Do autobusu brakuje 3 600 kg”).
3. **Co się liczy:** wpisany ciężar × powtórzenia. Hantle nie są podwajane, bo aplikacja nie wie, który ciężar wpisano. Ćwiczenie z masą ciała dodaje tylko dołożony ciężar. Przy podciąganiu wspomaganym ciężar pomaga, więc się nie liczy.
4. **Bez obciążenia nic nie ma:** przy 0 kg nie ma żadnego z przycisków, co odpowiada na powód wcześniejszego usunięcia.

## Konsekwencje

- Liczone na urządzeniu z zapisanych serii; bez zmian w backendzie, bazie i synchronizacji.
- Suma jest dla zabawy: nie korzystają z niej podpowiedzi ani rekordy.
- Ćwiczenie wspomagane jest rozpoznawane po nazwie; własne, nazwane inaczej, się liczy.
- **Zabezpieczenie:** `shared/parity/liftedKg.json` w obu zestawach parity; `WorkoutSummaryModal.test.tsx` i `LiftedButton.test.tsx` w obu klientach.
