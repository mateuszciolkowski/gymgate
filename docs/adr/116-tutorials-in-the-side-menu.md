---
paths: [frontend/src/utils/tour.ts, mobile/src/domain/tour.ts, frontend/src/components/navigation/TutorialModal.tsx, mobile/src/features/tour/TutorialModal.tsx, frontend/src/components/app/useTour.ts, mobile/src/features/tour/TourGuide.tsx, shared/parity/tour.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 116 — "Samouczek" Is a Button of the Side Menu and Covers More of the App

Partly supersedes ADR 100 (point 5) and extends ADR 111 (point 1).

## Context

The owner wants a bigger tutorial, opened from the menu that slides out on the left and not from Ustawienia.

## Decision

1. **"Samouczek" stands in the side menu**, above "Zgłoś uwagę", in both clients; on a computer it is in the menu that is always visible. It opens a window with the list of tutorials. Ustawienia have no such section any more.
2. **Three new tutorials** beside the three known ones: "Ćwiczenia" (search, parts, an exercise, an own one), "Historia i postępy" (Statystyki, the weeks in a row, the weights in each gym), "Podpowiedzi i przerwa" (the weight suggestions and the rest timer).
3. **"Plany" also shows the survey**, so its path has seven steps.
4. **"Dalej" also opens Statystyki and the settings of a workout**, because they only show something. It still never saves anything.
5. The first guide of a new user stays as short as before.

## Consequences

- A step waits when its button is not on the screen, as in ADR 100.
- **Guardrail:** fixture `tour.json`, `Tour.test.tsx`, `NavigationDrawer.test.tsx` (PWA), `tour.test.tsx`, `Drawer.test.tsx` (app).

---

<!-- PL -->

# ADR 116 — „Samouczek” to przycisk w bocznym menu i obejmuje więcej aplikacji

Częściowo zastępuje ADR 100 (punkt 5) i rozszerza ADR 111 (punkt 1).

## Kontekst

Właściciel chce większego samouczka, otwieranego z menu wysuwanego z lewej, a nie z Ustawień.

## Decyzja

1. **„Samouczek” stoi w bocznym menu**, nad „Zgłoś uwagę”, w obu klientach; na komputerze w menu, które widać zawsze. Otwiera okno z listą samouczków. W Ustawieniach nie ma już tej sekcji.
2. **Trzy nowe samouczki** obok trzech znanych: „Ćwiczenia” (wyszukiwanie, partie, ćwiczenie, własne), „Historia i postępy” (Statystyki, tygodnie z rzędu, ciężary na każdej siłowni), „Podpowiedzi i przerwa” (podpowiedzi ciężaru i odliczanie przerwy).
3. **„Plany” pokazują też ankietę**, więc ich ścieżka ma siedem kroków.
4. **„Dalej” otwiera także Statystyki i ustawienia treningu**, bo one tylko coś pokazują. Nadal niczego nie zapisuje.
5. Pierwszy przewodnik nowej osoby jest tak samo krótki jak dotąd.

## Konsekwencje

- Krok czeka, gdy jego przycisku nie ma na ekranie, jak w ADR 100.
- **Zabezpieczenie:** fixture `tour.json`, `Tour.test.tsx`, `NavigationDrawer.test.tsx` (PWA), `tour.test.tsx`, `Drawer.test.tsx` (apka).
