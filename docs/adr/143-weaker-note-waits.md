---
paths: [frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/components/lifted/LiftedRow.tsx, mobile/src/ui/LiftedPicture.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 143 — The Weaker Note Waits for a Second Workout, the Lifted Kilograms Show Their Drawing

Supersedes in part: [ADR 062](062-start-achievements.md) and [ADR 088](088-drop-note-is-calm.md) (when the drop note shows, and its text) and [ADR 119](119-lifted-kilograms.md) (the quiet button in the summary).

## Context

Two requests of the owner from training. "Ostatnio słabiej" came after a single lighter workout, also when someone comes back after a break and is already going up again (#662). In the summary of a workout the lifted kilograms hid their drawing behind a button (#660).

## Decision

1. **"Ostatnio słabiej" needs two or three lighter workouts in a row** in the same gym (ADR 102). One lighter workout says nothing.
2. **The newest one going up silences it**, even below the old weight: 80, 75, 77.5 kg is a good direction.
3. **A weight kept for a fourth time is the usual one**, so the note does not follow someone who chose a lighter weight.
4. The text: "Dwa ostatnie treningi lżej: 75 kg, wcześniej 80 kg. Tak bywa, wracaj do 80 kg spokojnie, po trochu." It no longer tells anyone to take the old weight at once, because after several weaker workouts that would be a jump.
5. **The summary shows the drawing, the number and the sentence at once**, as one row under the time and repetitions. Nothing to tap, nothing at 0 kg. Statystyki keep their row and window.

## Alternative considered

- Three lighter workouts as the minimum: with one leg day a week the note would come after three weeks.
- Comparing with the record: someone back after a long break would read it for months.

## Consequences

- A real drop is mentioned one workout later.
- **Guardrail:** `shared/parity/homeHints.json` (`dip`) in both parity suites; `WorkoutSummaryModal.test.tsx` in both clients.

<!-- PL -->
# ADR 143 — Notatka o słabszych treningach czeka na drugi, a podniesione kilogramy od razu mają rysunek

Częściowo zastępuje: [ADR 062](062-start-achievements.md) i [ADR 088](088-drop-note-is-calm.md) (kiedy pokazuje się notatka o spadku i jej tekst) oraz [ADR 119](119-lifted-kilograms.md) (dyskretny przycisk w podsumowaniu).

## Kontekst

Dwie prośby właściciela z treningu. „Ostatnio słabiej” pojawiało się po jednym lżejszym treningu, także gdy ktoś wraca po przerwie i już idzie w górę (#662). W podsumowaniu treningu podniesione kilogramy chowały rysunek za przyciskiem (#660).

## Decyzja

1. **„Ostatnio słabiej” wymaga dwóch lub trzech lżejszych treningów z rzędu** na tej samej siłowni (ADR 102). Jeden lżejszy trening nic nie mówi.
2. **Gdy najnowszy idzie w górę, notatki nie ma**, nawet poniżej dawnego ciężaru: 80, 75, 77,5 kg to dobry kierunek.
3. **Ciężar użyty czwarty raz jest już zwykłym ciężarem**, więc notatka nie chodzi za kimś, kto wybrał lżejszy.
4. Tekst: „Dwa ostatnie treningi lżej: 75 kg, wcześniej 80 kg. Tak bywa, wracaj do 80 kg spokojnie, po trochu.” Nie każe już od razu brać dawnego ciężaru, bo po kilku słabszych treningach byłby to skok.
5. **Podsumowanie od razu pokazuje rysunek, liczbę i zdanie**, jako jeden wiersz pod czasem i powtórzeniami. Niczego się nie klika, a przy 0 kg nic się nie pokazuje. Statystyki mają swój wiersz i okno bez zmian.

## Rozważana alternatywa

- Co najmniej trzy lżejsze treningi: przy jednym dniu nóg w tygodniu notatka przyszłaby po trzech tygodniach.
- Porównanie z rekordem: ktoś po długiej przerwie czytałby ją miesiącami.

## Konsekwencje

- O prawdziwym spadku aplikacja mówi o jeden trening później.
- **Zabezpieczenie:** `shared/parity/homeHints.json` (`dip`) w obu zestawach parity; `WorkoutSummaryModal.test.tsx` w obu klientach.
