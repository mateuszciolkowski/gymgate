---
paths: [frontend/src/utils/readySet.ts, mobile/src/domain/readySet.ts, frontend/src/utils/workoutLine.ts, mobile/src/domain/workoutLine.ts, shared/parity/readySet.json, shared/parity/workoutLine.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-087 – "Wpisz sam" Starts from the Last Values, Rows Count Sets Done

Supersedes in part: [ADR 076](076-plan-leads-into-the-workout.md) (point 6: the last weight as a grey hint), [ADR 047](047-three-set-choices-no-default.md) (point 2: an empty weight) and [ADR 080](080-current-exercise-stands-out.md) (point 1: a closed exercise shows only what is planned).

## Context

The owner tried to save the grey weight and could not: it looked filled in, but the field was empty. The owner also read "3 serie" on a closed exercise as three sets done.

## Decision

1. "Wpisz sam" opens the editor with the weight and reps of "Jak ostatnio" filled in. "Zapisz serię" saves them at once. The weight is selected, so the first digit replaces it, and −/+ count from it.
2. After "Dobiorę sam" on another machine the weight stays empty: the last one is from a different machine. With nothing known the editor opens at 0 × 1.
3. A closed exercise without sets reads "0 z 3 serii", like the open one.

## Alternative considered

Keeping the hint and letting "Zapisz serię" save it: the value would still look inactive.

## Consequences

- One tap on "Zapisz serię" can save the last weight without a look at it. That is what "Jak ostatnio" does too, and a saved set can be edited.
- **Guardrail:** fixtures `readySet.json` (`editor`) and `workoutLine.json`, `WorkoutItemCard.test.tsx` in both clients.

---

<!-- PL -->

# ADR-087 – „Wpisz sam” zaczyna od ostatnich wartości, wiersze liczą zrobione serie

Częściowo zastępuje: [ADR 076](076-plan-leads-into-the-workout.md) (punkt 6: ostatni ciężar jako szara podpowiedź), [ADR 047](047-three-set-choices-no-default.md) (punkt 2: pusty ciężar) i [ADR 080](080-current-exercise-stands-out.md) (punkt 1: zwinięte ćwiczenie pokazuje tylko plan).

## Kontekst

Właściciel próbował zapisać szary ciężar i nie mógł: wyglądał na wpisany, a pole było puste. „3 serie” przy zwiniętym ćwiczeniu odczytał też jako trzy zrobione serie.

## Decyzja

1. „Wpisz sam” otwiera edytor z wpisanym ciężarem i powtórzeniami z „Jak ostatnio”. „Zapisz serię” od razu je zapisuje. Ciężar jest zaznaczony, więc pierwsza cyfra go zastępuje, a −/+ liczą od niego.
2. Po „Dobiorę sam” na innej maszynie ciężar zostaje pusty, bo ostatni jest z innej maszyny. Gdy nic nie wiadomo, edytor otwiera się na 0 × 1.
3. Zwinięte ćwiczenie bez serii pokazuje „0 z 3 serii”, tak jak otwarte.

## Rozważana alternatywa

Zostawić podpowiedź i pozwolić ją zapisać przyciskiem „Zapisz serię”: wartość dalej wyglądałaby na nieaktywną.

## Konsekwencje

- Jedno dotknięcie „Zapisz serię” może zapisać ostatni ciężar bez spojrzenia na niego. Tak samo działa „Jak ostatnio”, a zapisaną serię można poprawić.
- **Zabezpieczenie:** fixture `readySet.json` (`editor`) i `workoutLine.json`, `WorkoutItemCard.test.tsx` w obu klientach.
