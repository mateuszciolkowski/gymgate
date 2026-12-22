---
paths: [frontend/src/features/plans/components/PlansScreen.tsx, frontend/src/features/plans/components/PlanCard.tsx, frontend/src/utils/planShelf.ts, mobile/src/features/plans/PlansScreen.tsx, mobile/src/features/plans/PlanCard.tsx, mobile/src/domain/planShelf.ts, shared/parity/planShelf.json]
owner: "@mateuszciolkowski"
status: accepted
---
# ADR-081 – On Plany the Active Plan Is First and Open, the Others Are Rows

Supersedes in part: ADR 067 (the star on the card, "Ulubione" and "Pozostałe" sections), ADR 070 and ADR 073 ("✓ Aktywny" and "✎ Edytuj plan" buttons on the card), ADR 076 (a start button at every day).

## Context

A design review showed several filled buttons on Plany at once, every plan fully open, so one plan filled the screen, and controls used once a month (star, edit, active) as visible as the daily start. The owner approved mockups of the screen.

## Decision

1. "Moje" lists the active plan, then favourites, then the rest. The active plan is always open, in an accent frame with the label "Aktywny", and has the only filled button: "Rozpocznij <today's day>".
2. Other plans are one row each: name, days, version, when last done. A tap opens one of them beside the active one, with "Ustaw jako aktywny" as a quiet button. Without an active plan the first one starts open.
3. A day is a row; a tap shows its exercises. Today's day says "Dziś", the others have a text button "Zacznij".
4. Editing, favourite and "Wyłącz jako aktywny" are under "⋯" of an open plan. A one-day plan also has the new version and delete there. An admin has "⋯" on each built-in day.
5. "Gotowe": one plan open at a time with "Zacznij z tym planem". The star is gone there: a built-in favourite changed nothing but the order.
6. Search and sorting show from 6 plans in the tab. While hidden they do not filter.

## Alternative considered

Keeping the star and "Edytuj plan" on the card: one tap less for something done rarely, at the cost of the row staying readable.

## Consequences

- Favouriting, editing and changing the active plan take one more tap.
- Favourites already set on built-in plans stay in the database and in the API; the list ignores them.
- Order, open plans, the 6-plan limit and "ostatnio" are shared rules: `shared/parity/planShelf.json`.
- **Guardrail:** `PlansScreen.test.tsx` (PWA), `plans.test.tsx` (app).

---

<!-- PL -->
# ADR-081 – W Planach aktywny plan jest pierwszy i otwarty, pozostałe to wiersze

Częściowo zastępuje: ADR 067 (gwiazdka na karcie, sekcje „Ulubione” i „Pozostałe”), ADR 070 i ADR 073 (przyciski „✓ Aktywny” i „✎ Edytuj plan” na karcie), ADR 076 (przycisk startu przy każdym dniu).

## Kontekst

Przegląd wyglądu pokazał w Planach kilka wypełnionych przycisków naraz, każdy plan w całości rozwinięty, więc jeden zajmował ekran, oraz rzeczy używane raz w miesiącu (gwiazdka, edycja, aktywny) tak samo widoczne jak codzienny start. Właściciel zatwierdził makiety ekranu.

## Decyzja

1. „Moje” pokazuje aktywny plan, potem ulubione, potem resztę. Aktywny plan jest zawsze otwarty, w ramce w kolorze akcentu z etykietą „Aktywny”, i ma jedyny wypełniony przycisk: „Rozpocznij <dzisiejszy dzień>”.
2. Pozostałe plany to po jednym wierszu: nazwa, dni, wersja, kiedy ostatnio. Stuknięcie otwiera jeden z nich obok aktywnego, z „Ustaw jako aktywny” jako cichym przyciskiem. Bez aktywnego planu otwarty jest na początku pierwszy.
3. Dzień to wiersz; stuknięcie pokazuje jego ćwiczenia. Dzisiejszy dzień ma „Dziś”, pozostałe przycisk tekstowy „Zacznij”.
4. Edycja, ulubione i „Wyłącz jako aktywny” są pod „⋯” otwartego planu. Plan jednodniowy ma tam też nową wersję i usuwanie. Administrator ma „⋯” przy każdym dniu wbudowanym.
5. „Gotowe”: jeden otwarty plan naraz z „Zacznij z tym planem”. Gwiazdki tam nie ma: ulubiony plan wbudowany zmieniał tylko kolejność.
6. Szukanie i sortowanie pokazują się od 6 planów w zakładce. Ukryte nie filtrują.

## Rozważana alternatywa

Zostawienie gwiazdki i „Edytuj plan” na karcie: jedno stuknięcie mniej przy czymś robionym rzadko, kosztem czytelności wiersza.

## Konsekwencje

- Ulubione, edycja i zmiana aktywnego planu wymagają jednego stuknięcia więcej.
- Gwiazdki ustawione wcześniej na planach wbudowanych zostają w bazie i w API; lista je pomija.
- Kolejność, otwarte plany, próg 6 planów i „ostatnio” to wspólne zasady: `shared/parity/planShelf.json`.
- **Zabezpieczenie:** `PlansScreen.test.tsx` (PWA), `plans.test.tsx` (apka).
