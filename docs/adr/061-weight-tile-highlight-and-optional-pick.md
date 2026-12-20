---
paths: [frontend/src/features/workouts/components/SummaryStatsCard.tsx, frontend/src/features/workouts/components/HomeScreen.tsx, frontend/src/utils/summaryStats.ts, mobile/src/features/workouts/SummaryStatsCard.tsx, mobile/src/features/workouts/HomeScreen.tsx, mobile/src/domain/summaryStats.ts, shared/parity/summaryStats.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-061 – The "Waga" Tile Asks for Today's Weight; Without Tracking It Is an Optional Pick

## Context

ADR 056 put a "Dodaj dzisiejszą wagę" button under the summary card on Start when weight tracking is on and today has no entry, and ADR 053 hid the "Waga" tile completely when tracking is off. The owner said (20.12.2026) that the button should go, that the tile itself should make it clearer that today's weight is missing, that with tracking on "Waga" stays pinned as the third tile, and that with tracking off "Waga" can still be added to the card as an optional stat; also that the tiles should carry information that helps or motivates, and be centred.

## Decision

1. **No button under the card.** Start shows no "Dodaj dzisiejszą wagę" button; the "Waga" tile is the only entry point there.
2. **Highlight:** with tracking on and no entry for today (including an empty log), the "Waga" tile gets an accent tint and outline, and its label and unit turn accent; a tap opens the entry as before. With an entry for today it looks like the other tiles.
3. **Tracking on:** unchanged from ADR 053: "Waga" is the fixed third tile and the picker picks two others.
4. **Tracking off:** "Waga" is offered in the picker as an ordinary stat (three picks); when picked it shows the last weight without the highlight, and a tap opens the entry. Gaps are never filled with "Waga" (`cardStats`).
5. **Default choice** is "Ten tydzień", "Seria", "Ten rok" (`DEFAULT_SUMMARY_STATS`), so a user who never picked sees no weight without tracking; with tracking "Waga" is appended as before.
6. **"Do celu"** (`weekToGoal`, "Do celu w tym tygodniu" in the picker) is a new optional stat: workouts left to this week's goal, "✓ cel zrobiony" once reached, "– brak celu" without a goal. The year and month counters stay in the picker.
7. **Centred tiles:** label, value and unit are centred in each tile; the "+" of "Waga" sits in the tile's corner.
8. Supersedes ADR 053 point 3 ("Off": no "Waga" tile, picker without "Waga") and the "Dodaj dzisiejszą wagę" button of ADR 056 point 2. No backend, schema or sync change.

## Alternative considered

- Keep the button and also highlight the tile: two controls for the same action, which the owner did not want.
- Hide "Waga" whenever tracking is off, even when picked: then the switch would mean two things (suggestions and the card); the pick now decides the card.

## Consequences

- A device whose saved choice already contains "Waga" (the ADR 045 swap) shows it after tracking is switched off, until the user picks something else.
- **Guardrail:** `shared/parity/summaryStats.json` (`card`, `parse`) in both parity suites; `SummaryStatsCard.test.tsx` and `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-061 – Kafelek „Waga” prosi o dzisiejszą wagę; bez śledzenia to opcjonalny wybór

## Kontekst

ADR 056 dodał na Start przycisk „Dodaj dzisiejszą wagę” pod kartą podsumowania, gdy śledzenie wagi jest włączone i brak dzisiejszego wpisu, a ADR 053 całkiem ukrywał kafelek „Waga” przy wyłączonym śledzeniu. Właściciel powiedział (20.12.2026), że przycisk ma zniknąć, sam kafelek ma wyraźniej pokazywać, że brakuje dzisiejszej wagi, przy włączonym śledzeniu „Waga” zostaje przypięta jako trzeci kafelek, a przy wyłączonym można ją dodać do karty jako opcjonalną statystykę; do tego kafelki mają nieść informacje, które pomagają albo motywują, i być wyśrodkowane.

## Decyzja

1. **Bez przycisku pod kartą.** Start nie pokazuje przycisku „Dodaj dzisiejszą wagę”; jedynym wejściem jest tam kafelek „Waga”.
2. **Wyróżnienie:** przy włączonym śledzeniu i braku dzisiejszego wpisu (także przy pustym dzienniku) kafelek „Waga” dostaje tło i obrys w kolorze akcentu, a etykieta i jednostka są w kolorze akcentu; dotknięcie otwiera wpis jak wcześniej. Z dzisiejszym wpisem wygląda jak pozostałe kafelki.
3. **Śledzenie włączone:** bez zmian względem ADR 053: „Waga” to stały trzeci kafelek, a w wyborze zaznacza się dwie inne.
4. **Śledzenie wyłączone:** „Waga” jest w wyborze jak zwykła statystyka (trzy do zaznaczenia); wybrana pokazuje ostatnią wagę bez wyróżnienia, a dotknięcie otwiera wpis. Luk nigdy nie wypełnia „Waga” (`cardStats`).
5. **Domyślny wybór** to „Ten tydzień”, „Seria”, „Ten rok” (`DEFAULT_SUMMARY_STATS`), więc ktoś, kto nic nie wybrał, bez śledzenia nie widzi wagi; ze śledzeniem „Waga” jest doklejana jak wcześniej.
6. **„Do celu”** (`weekToGoal`, w wyborze „Do celu w tym tygodniu”) to nowa opcjonalna statystyka: ile treningów zostało do celu tego tygodnia, „✓ cel zrobiony” po jego osiągnięciu, „– brak celu” bez celu. Liczniki roczne i miesięczne zostają w wyborze.
7. **Wyśrodkowane kafelki:** etykieta, wartość i jednostka są na środku kafelka; „+” przy „Waga” jest w rogu.
8. Zastępuje punkt 3 ADR 053 („Wyłączone”: brak kafelka „Waga”, wybór bez „Waga”) i przycisk „Dodaj dzisiejszą wagę” z punktu 2 ADR 056. Bez zmian w backendzie, schemacie i synchronizacji.

## Rozważona alternatywa

- Zostawić przycisk i dodatkowo wyróżnić kafelek: dwa elementy do tej samej akcji, czego właściciel nie chciał.
- Ukrywać „Waga” przy wyłączonym śledzeniu, nawet gdy wybrana: przełącznik znaczyłby wtedy dwie rzeczy (sugestie i kartę); o karcie decyduje teraz wybór.

## Konsekwencje

- Urządzenie, którego zapisany wybór zawiera już „Waga” (zamiana z ADR 045), pokazuje ją po wyłączeniu śledzenia, dopóki użytkownik nie wybierze czegoś innego.
- **Guardrail:** `shared/parity/summaryStats.json` (`card`, `parse`) w obu zestawach parytetu; `SummaryStatsCard.test.tsx` i `HomeScreen.test.tsx` w obu klientach.
