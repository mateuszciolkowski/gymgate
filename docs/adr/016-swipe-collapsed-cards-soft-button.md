---
paths: [frontend/src/features/workouts/components/workout-detail/SwipeToDelete.tsx, frontend/src/features/workouts/components/workout-detail/useUndoableSetDelete.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, frontend/src/features/workouts/components/workout-detail/SetRowEditable.tsx, mobile/src/features/workouts/SwipeToDelete.tsx, mobile/src/features/workouts/useUndoableSetDelete.ts, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutScreen.tsx, frontend/src/utils/swipeDelete.ts, mobile/src/domain/swipeDelete.ts, shared/parity/swipeDelete.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-12
---

# ADR-016 – Only a Collapsed Exercise Card Swipes; the Delete Button Is a Soft Tint

## Context

Supersedes [ADR 015](015-swipe-reveals-delete-button.md). After trying ADR 015 the owner asked for two changes on 2026-12-12: the trash icon should be smaller and the button less red, and a whole exercise should be removable only while its card is collapsed; an expanded card should let only its sets be swiped.

## Decision

- Everything in ADR 015 holds (partial swipe opens the button, a tap on it or a full swipe deletes, "Cofnij" toast, one open row), with these changes:
- A whole exercise card swipes only while it is collapsed. While expanded, the card does not swipe; its sets do. The swipe wrapper stays in place and is only switched off, so expanding a card does not reset it.
- The uncovered button is a soft red tint (error colour at about 18% opacity) with an 18 px red trash icon, instead of a full red block with a 22 px white icon.

## Alternative considered

- Keep swiping the expanded card outside its sets (ADR 014/015): a swipe meant for a set but started just beside it removed the whole exercise.
- Drop the tint and show only the icon: the uncovered area would look empty on light themes.

## Consequences

- To remove an exercise by swiping, collapse it first; the bin button still works when expanded.
- **Guardrail:** "an expanded card does not swipe as a whole" in `SwipeDeleteSets.test.tsx` (PWA) and "does not swipe while expanded" in `swipeDeleteSets.test.tsx` (app).

---

<!-- PL -->

# ADR-016 – Przesuwa się tylko zwinięta karta ćwiczenia; przycisk usuwania ma delikatne tło

## Kontekst

Zastępuje [ADR 015](015-swipe-reveals-delete-button.md). Po wypróbowaniu ADR 015 właściciel poprosił 2026-12-12 o dwie zmiany: ikona kosza ma być mniejsza, a przycisk mniej czerwony, i całe ćwiczenie ma się dać usunąć tylko przy zwiniętej karcie; w rozwiniętej przesuwają się tylko serie.

## Decyzja

- Wszystko z ADR 015 obowiązuje (częściowe przesunięcie otwiera przycisk, tapnięcie go albo pełne przesunięcie usuwa, pasek „Cofnij”, jeden otwarty wiersz), z tymi zmianami:
- Cała karta ćwiczenia przesuwa się tylko, gdy jest zwinięta. Rozwinięta karta się nie przesuwa; przesuwają się jej serie. Opakowanie gestu zostaje na miejscu i jest tylko wyłączane, więc rozwinięcie karty jej nie resetuje.
- Odsłonięty przycisk ma delikatne czerwone tło (kolor błędu z ok. 18% krycia) i czerwoną ikonę kosza 18 px zamiast pełnego czerwonego bloku z białą ikoną 22 px.

## Rozważana alternatywa

- Zostawić przesuwanie rozwiniętej karty poza seriami (ADR 014/015): przesunięcie przeznaczone dla serii, ale zaczęte tuż obok niej, usuwało całe ćwiczenie.
- Bez tła, sama ikona: na jasnych motywach odsłonięte miejsce wyglądałoby pusto.

## Konsekwencje

- Żeby usunąć ćwiczenie przesunięciem, trzeba je najpierw zwinąć; kosz na karcie działa też w rozwiniętej.
- **Zabezpieczenie:** „an expanded card does not swipe as a whole” w `SwipeDeleteSets.test.tsx` (PWA) i „does not swipe while expanded” w `swipeDeleteSets.test.tsx` (apka).
