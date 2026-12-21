---
paths: [frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, frontend/src/utils/planDays.ts, mobile/src/domain/planDays.ts, shared/parity/planDays.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-068 – A Plan With Days Is Edited on Its Own Screen

## Context

ADR 065 and 067 put every action of a plan with days on its card in "Moje": "+ Dzień", a drag handle and a "⋯" menu on each day. The card got crowded; the owner asked (21.12.2026) for one "Edytuj" button that opens the plan's editing, with the plan's general settings first and then each day edited on its own.

## Decision

1. In "Moje" the card of a plan with days shows its name, the day count, the star, the active button (ADR 067) and "Edytuj"; its days only start a workout. "+ Dzień", the drag handles and the day menus leave the card. Built-in plans and one-day plans keep their cards.
2. "Edytuj" opens the screen "Edytuj plan": the plan's name (renaming gives every day row the new name, `programRename`), the days in order with drag and drop (ADR 067 point 3 moves here), for each day "Edytuj" (the existing day form) and its removal, "+ Dodaj dzień", and "Usuń plan" (every day, after a confirmation).
3. No backend change: a rename and a new order are ordinary plan updates of each day row.

The rename rule lives in `planDays.ts` of both clients, checked by `shared/parity/planDays.json` (`rename`).

## Consequences

- The card is short; editing a plan with days happens in one place in both clients.
- A rename or a reorder is several row updates; one that fails leaves the others done (a retry finishes it).
- **Guardrail:** `shared/parity/planDays.json` and the plan screen tests in both clients.

<!-- PL -->

# ADR-068 – Plan z dniami edytuje się na osobnym ekranie

## Kontekst

ADR 065 i 067 umieściły wszystkie akcje planu z dniami na jego karcie w „Moje”: „+ Dzień”, uchwyt do przeciągania i menu „⋯” przy każdym dniu. Karta zrobiła się zatłoczona; właściciel poprosił (21.12.2026) o jeden przycisk „Edytuj”, który otwiera edycję planu, najpierw z ogólnymi ustawieniami planu, a potem z każdym dniem edytowanym osobno.

## Decyzja

1. W „Moje” karta planu z dniami pokazuje nazwę, liczbę dni, gwiazdkę, przycisk aktywnego planu (ADR 067) i „Edytuj”; jej dni tylko rozpoczynają trening. „+ Dzień”, uchwyty i menu dni znikają z karty. Plany gotowe i plany jednodniowe zachowują swoje karty.
2. „Edytuj” otwiera ekran „Edytuj plan”: nazwę planu (zmiana nadaje każdemu wierszowi dnia nową nazwę, `programRename`), dni po kolei z przeciąganiem (punkt 3 ADR 067 przenosi się tutaj), przy każdym dniu „Edytuj” (istniejący formularz dnia) i usuwanie, „+ Dodaj dzień” oraz „Usuń plan” (wszystkie dni, po potwierdzeniu).
3. Bez zmian w backendzie: zmiana nazwy i nowa kolejność to zwykłe aktualizacje każdego wiersza dnia.

Zasada zmiany nazwy jest w `planDays.ts` obu klientów, sprawdzana przez `shared/parity/planDays.json` (`rename`).

## Konsekwencje

- Karta jest krótka; plan z dniami edytuje się w jednym miejscu w obu klientach.
- Zmiana nazwy albo kolejności to kilka aktualizacji wierszy; jedna nieudana zostawia pozostałe zrobione (ponowienie to dokańcza).
- **Zabezpieczenie:** `shared/parity/planDays.json` i testy ekranów planów w obu klientach.
