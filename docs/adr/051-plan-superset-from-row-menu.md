---
paths: [frontend/src/utils/superset.ts, mobile/src/domain/superset.ts, shared/parity/superset.json, frontend/src/features/plans/components/PlanFormScreen.tsx, mobile/src/features/plans/PlanFormScreen.tsx, mobile/src/features/plans/ReorderList.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-051 – Plan Superset Is Made From the Exercise's Menu and Moves as One Block

Supersedes point 3 of [ADR 043](043-supersets-mark-only.md) (the "⇄ Połącz w superserię z następnym" button between neighbours) and the plan-editor part of point 2 (a pair is two neighbours that a reorder may split). The rest of ADR 043 stays; the backend contract (`supersetGroups`) is unchanged.

## Context

Feedback #374: the link button between exercises clutters the plan editor. The owner wants it under "more options" of an exercise, a choice of the partner, then one drag and drop for the pair, and an unlink that returns to normal rows.

## Decision

1. Each exercise row of the plan editor has a "⋯" button. Its menu has "⇄ Połącz w superserię" (exercise outside a pair) or "Rozłącz superserię" (in a pair). The between-rows buttons are gone. Alternatives and "Usuń ćwiczenie z planu" stay on the row as before.
2. "⇄ Połącz w superserię" opens "Superseria" with "Z czym połączyć <nazwa>?" and the other exercises of the plan outside a pair. The chosen one moves right after the first (`linkWithPartner`), so a pair is always two neighbours.
3. A pair is one block in drag and drop (`moveSupersetBlock`): dragging either row moves both, order A1/A2 kept; a single row dragged over a pair jumps the whole pair, so a drag cannot split it. The accent frame, the "⇄ SUPERSERIA" pill and "Rozłącz" stay.
4. Both clients share the logic and the fixture cases `linkWith` and `moveBlock` in `shared/parity/superset.json`.

## Alternative considered

- Keeping the buttons and only moving the pair together: does not answer the request to declutter.
- Partner picked by dragging one row onto another: not discoverable and clashes with reordering.

## Consequences

- Pairs from older data where the two were not neighbours are still dropped when the plan editor opens them (unchanged `normalizeSupersets`).
- **Guardrail:** the parity fixture, `planDraft.test.ts` / `PlanFormScreen.test.tsx` (PWA), `plans.test.tsx` (app).

<!-- PL -->

# ADR-051 – Superserię w planie robi się z menu ćwiczenia i przesuwa jako jeden blok

Zastępuje punkt 3 z [ADR 043](043-supersets-mark-only.md) (przycisk „⇄ Połącz w superserię z następnym” między sąsiadami) oraz część punktu 2 dotyczącą edytora planu (para to dwaj sąsiedzi, których zmiana kolejności może rozdzielić). Reszta ADR 043 zostaje; kontrakt backendu (`supersetGroups`) bez zmian.

## Kontekst

Zgłoszenie #374: przycisk łączenia między ćwiczeniami zaśmieca edytor planu. Właściciel chce go w „więcej opcji” ćwiczenia, potem wyboru partnera, potem jednego przeciągania pary i rozłączenia, po którym wszystko jest znów normalne.

## Decyzja

1. Każdy wiersz ćwiczenia w edytorze planu ma przycisk „⋯”. Jego menu ma „⇄ Połącz w superserię” (ćwiczenie bez pary) albo „Rozłącz superserię” (w parze). Przyciski między wierszami zniknęły. Alternatywy i „Usuń ćwiczenie z planu” zostają na wierszu jak wcześniej.
2. „⇄ Połącz w superserię” otwiera „Superseria” z pytaniem „Z czym połączyć <nazwa>?” i pozostałymi ćwiczeniami planu bez pary. Wybrane trafia tuż pod pierwsze (`linkWithPartner`), więc para to zawsze dwaj sąsiedzi.
3. Para to jeden blok w przeciąganiu (`moveSupersetBlock`): przeciągnięcie któregokolwiek wiersza przesuwa oba, kolejność A1/A2 zostaje; pojedynczy wiersz przeciągnięty nad parę przeskakuje całą parę, więc przeciąganie nie rozdzieli pary. Ramka w kolorze akcentu, pigułka „⇄ SUPERSERIA” i „Rozłącz” zostają.
4. Oba klienty mają tę samą logikę i przypadki `linkWith` i `moveBlock` w `shared/parity/superset.json`.

## Rozważona alternatywa

- Zostawić przyciski i tylko przesuwać parę razem: nie odpowiada na prośbę o uproszczenie widoku.
- Wybór partnera przez przeciągnięcie jednego wiersza na drugi: trudne do odkrycia i koliduje ze zmianą kolejności.

## Konsekwencje

- Pary ze starych danych, których ćwiczenia nie sąsiadowały, nadal są usuwane przy otwarciu planu w edytorze (`normalizeSupersets` bez zmian).
- **Zabezpieczenie:** fixture parytetu, `planDraft.test.ts` / `PlanFormScreen.test.tsx` (PWA), `plans.test.tsx` (apka).
