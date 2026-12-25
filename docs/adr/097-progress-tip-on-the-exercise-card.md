---
paths: [frontend/src/utils/progressTip.ts, mobile/src/domain/progressTip.ts, shared/parity/progressTip.json, frontend/src/features/workouts/components/workout-detail/ProgressTipBox.tsx, mobile/src/features/workouts/ProgressTipBox.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-25
---

# ADR-097 – The Exercise Card Says What to Add Today, Then Stays Short

Supersedes in part: [ADR 047](047-three-set-choices-no-default.md) (point 4: no explanation line) and [ADR 041](041-ready-set-replaces-chips-and-hint.md) (the removed advice box) and [ADR 096](096-weaker-note-is-visible-and-second-set-is-named.md) (point 2: the name "Poprzednia seria"). [ADR 020](020-progression-assistant-only-when-more.md) still decides when the assistant speaks.

## Context

The owner missed the box that said what to add today. The old one was removed because it was long and stayed over the sets for the whole exercise. "Sugerowane" alone shows numbers but not the reason.

## Decision

1. **Before the first set** the card shows a box above the choices: what to add today and why ("Dziś 140 kg." / "Ostatnio 135 kg weszło w każdej serii. Spróbuj 140 kg × 5."). It shows for more weight, one more rep and one more set.
2. **After a set done as suggested** the box is one line with the numbers: "140 kg × 5 weszło. Jeszcze dwie takie.", before the last planned set "Dobrze idzie. Ostatnia seria: 140 kg × 5."
3. **After "Jak ostatnio"** the box is gone. When a suggested set was done and the next one is weaker, it says "Dziś ciężej? Zostań przy 135 kg."
4. The logged numbers decide, not the button: the same values typed by hand count, and the text survives a reload.
5. Nothing is pre-selected and the three choices stay as they are. With suggestions off (the default) there is no box.
6. From the second set the first choice shows only the values it saves ("140 kg × 5"), without a name. "Poprzednia seria" sounded wrong to the owner and broke into two lines. Screen readers hear "Zapisz 140 kg × 5".

## Alternative considered

- The old box over all sets: the reason it was removed.
- Praise after every set: it sounds false when the set was not the suggested one.

## Consequences

- The card is about 85 px higher before the first set and about 45 px higher after a suggested set.
- **Guardrail:** `shared/parity/progressTip.json` run by both parity suites; `WorkoutItemCard.test.tsx` in both clients.

<!-- PL -->

# ADR-097 – Karta ćwiczenia mówi, co dziś dołożyć, a potem mówi krótko

Częściowo zastępuje: [ADR 047](047-three-set-choices-no-default.md) (punkt 4: bez linijki wyjaśnienia) i [ADR 041](041-ready-set-replaces-chips-and-hint.md) (usunięta ramka z poradą) i [ADR 096](096-weaker-note-is-visible-and-second-set-is-named.md) (punkt 2: nazwa „Poprzednia seria”). [ADR 020](020-progression-assistant-only-when-more.md) dalej rozstrzyga, kiedy asystent się odzywa.

## Kontekst

Właścicielowi brakowało ramki, która mówi, co dziś dołożyć. Poprzednia zniknęła, bo była długa i wisiała nad seriami przez całe ćwiczenie. Samo „Sugerowane” pokazuje liczby, ale nie powód.

## Decyzja

1. **Przed pierwszą serią** karta pokazuje nad wyborami ramkę: co dziś dołożyć i dlaczego („Dziś 140 kg.” / „Ostatnio 135 kg weszło w każdej serii. Spróbuj 140 kg × 5.”). Pojawia się przy większym ciężarze, dodatkowym powtórzeniu i dodatkowej serii.
2. **Po serii zrobionej jak w propozycji** ramka to jedna linijka z liczbami: „140 kg × 5 weszło. Jeszcze dwie takie.”, a przed ostatnią zaplanowaną serią „Dobrze idzie. Ostatnia seria: 140 kg × 5.”
3. **Po „Jak ostatnio”** ramki nie ma. Gdy seria z propozycji się udała, a następna wyszła słabiej, pisze „Dziś ciężej? Zostań przy 135 kg.”
4. Decydują zapisane liczby, a nie przycisk: te same wartości wpisane ręcznie też się liczą, a tekst przetrwa odświeżenie.
5. Nic nie jest zaznaczone z góry, a trzy wybory zostają bez zmian. Przy wyłączonych sugestiach (domyślnie) ramki nie ma.
6. Od drugiej serii pierwszy wybór pokazuje same liczby, które zapisze („140 kg × 5”), bez nazwy. „Poprzednia seria” brzmiała właścicielowi źle i łamała się na dwie linijki. Czytnik ekranu mówi „Zapisz 140 kg × 5”.

## Rozważana alternatywa

- Dawna ramka nad wszystkimi seriami: właśnie dlatego zniknęła.
- Pochwała po każdej serii: brzmi fałszywie, gdy seria nie była tą proponowaną.

## Konsekwencje

- Karta jest wyższa o ok. 85 px przed pierwszą serią i o ok. 45 px po serii z propozycji.
- **Zabezpieczenie:** `shared/parity/progressTip.json` uruchamiany przez oba zestawy parity; `WorkoutItemCard.test.tsx` w obu klientach.
