---
paths: [frontend/src/utils/progressTip.ts, mobile/src/domain/progressTip.ts, shared/parity/progressTip.json, frontend/src/features/workouts/components/workout-detail/SetChoiceRow.tsx, mobile/src/features/workouts/SetChoiceRow.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-101 – Before a Set: "Powtórz" or "Spróbuj", Typing Is the Quiet Third

Supersedes in part: [ADR 097](097-progress-tip-on-the-exercise-card.md) (points 1, 2, 3, 5 and 6: the box, its texts and the unnamed first button) and [ADR 047](047-three-set-choices-no-default.md) (point 1: three equal buttons and their names). [ADR 020](020-progression-assistant-only-when-more.md) still decides when the assistant speaks, [ADR 087](087-own-set-starts-from-last-values.md) what the editor opens with.

## Context

The three buttons looked the same, although two save at once and one opens an editor. The first was called "Jak ostatnio" before the first set and had no name after it, so the owner could not tell where its numbers came from. After choosing the suggestion he wanted to simply go on with it. The box above repeated the numbers of the buttons in long sentences that sounded written by a machine. He picked this layout from four clickable mockups (`docs/superpowers/mockups/`).

## Decision

1. **Two equal buttons save in one tap**: a constant name on top, the numbers big below it.
   - "Powtórz": the set just done; before the first one, the last workout.
   - "Spróbuj +2,5 kg" / "Spróbuj +1 powt.": the assistant's proposal and how much more it is than "Powtórz".
2. **"Spróbuj" goes away once there is nothing more to try**: the last set reached it or was heavier. One wide "Powtórz" is left.
3. **"Lżej"** takes its place when a suggested weight was done and the next set fell short. It saves the weight of the last session, and goes away once that weight is back.
4. **"Wpisz inny wynik"** is a quieter, full-width button below, because it opens the editor. With no known values it is the only button, "Wpisz wynik".
5. **The box is replaced by one plain line** under "Seria 2 z 3", with facts only: "Ostatnio 60 kg × 8, 8, 8" before the first set, "Dziś 4 serie zamiast 3" for an extra set, "Jeszcze 2 razy to samo" after a set done as suggested. No praise and no repeated goal.
6. Nothing is pre-selected. The logged numbers decide, not the button, as in ADR 097. With suggestions off (the default) there is no line and no second button.

## Alternative considered

- Choosing "as last time" or "suggested" once per exercise: one more tap on every exercise. Hiding what no longer applies gives the same result without it.
- One big ready proposal with a small "Zmień": it pushes one value, against ADR 047.

## Consequences

- A user who did more than the suggestion no longer sees the lower proposal.
- **Guardrail:** `shared/parity/progressTip.json` run by both parity suites; `WorkoutItemCard.test.tsx` in both clients.

---

<!-- PL -->

# ADR-101 – Przed serią: „Powtórz” albo „Spróbuj”, a wpisywanie jest cichym trzecim wyborem

Zastępuje częściowo: [ADR 097](097-progress-tip-on-the-exercise-card.md) (punkty 1, 2, 3, 5 i 6: ramka, jej teksty i pierwszy przycisk bez nazwy) i [ADR 047](047-three-set-choices-no-default.md) (punkt 1: trzy równe przyciski i ich nazwy). [ADR 020](020-progression-assistant-only-when-more.md) dalej decyduje, kiedy asystent się odzywa, a [ADR 087](087-own-set-starts-from-last-values.md), z czym otwiera się edytor.

## Kontekst

Trzy przyciski wyglądały tak samo, choć dwa zapisują od razu, a jeden otwiera edytor. Pierwszy nazywał się „Jak ostatnio” przed pierwszą serią, a potem nie miał nazwy, więc właściciel nie wiedział, skąd są liczby. Po wybraniu sugestii chciał po prostu dalej nią iść. Ramka nad przyciskami powtarzała ich liczby w długich zdaniach, które brzmiały jak z automatu. Ten układ wybrał z czterech klikalnych makiet (`docs/superpowers/mockups/`).

## Decyzja

1. **Dwa równe przyciski zapisują jednym dotknięciem**: na górze stała nazwa, pod nią duże liczby.
   - „Powtórz”: seria zrobiona przed chwilą; przed pierwszą serią ostatni trening.
   - „Spróbuj +2,5 kg” / „Spróbuj +1 powt.”: propozycja asystenta i o ile to więcej niż „Powtórz”.
2. **„Spróbuj” znika, gdy nie ma już czego próbować**: ostatnia seria tyle osiągnęła albo była cięższa. Zostaje jeden szeroki przycisk „Powtórz”.
3. **„Lżej”** wchodzi na jego miejsce, gdy sugerowany ciężar był zrobiony, a następna seria wyszła słabiej. Zapisuje ciężar z ostatniego treningu i znika, gdy ten ciężar wróci.
4. **„Wpisz inny wynik”** to spokojniejszy przycisk na całą szerokość niżej, bo otwiera edytor. Bez znanych wartości jest jedynym przyciskiem: „Wpisz wynik”.
5. **Zamiast ramki jest jedna zwykła linijka** pod „Seria 2 z 3”, z samymi faktami: „Ostatnio 60 kg × 8, 8, 8” przed pierwszą serią, „Dziś 4 serie zamiast 3” przy dodatkowej serii, „Jeszcze 2 razy to samo” po serii zrobionej jak w propozycji. Bez pochwał i bez powtarzania celu.
6. Nic nie jest zaznaczone. Decydują zapisane liczby, nie przycisk, jak w ADR 097. Przy wyłączonych sugestiach (domyślnie) nie ma linijki ani drugiego przycisku.

## Rozważona alternatywa

- Wybór „jak ostatnio” albo „sugerowane” raz na ćwiczenie: jedno dotknięcie więcej przy każdym ćwiczeniu. Chowanie tego, co już nie pasuje, daje to samo bez niego.
- Jedna duża gotowa propozycja z małym „Zmień”: podsuwa jedną wartość, wbrew ADR 047.

## Konsekwencje

- Kto zrobił więcej niż w propozycji, nie widzi już niższej propozycji.
- **Zabezpieczenie:** `shared/parity/progressTip.json` w obu zestawach parity; `WorkoutItemCard.test.tsx` w obu klientach.
