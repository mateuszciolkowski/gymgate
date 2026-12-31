---
paths: [frontend/src/utils/dayCard.ts, frontend/src/features/workouts/components/HomeScreen.tsx, frontend/src/features/workouts/components/DayCard.tsx, frontend/src/features/knowledge/components/ArticleCard.tsx, mobile/src/domain/dayCard.ts, mobile/src/features/workouts/HomeScreen.tsx, mobile/src/features/workouts/DayCard.tsx, mobile/src/features/knowledge/ArticleCard.tsx, shared/parity/dayCard.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 172 — Cards of the Day on Start

Partly supersedes [ADR 152](152-start-tiles.md) (which tiles there are, when the article shows), [ADR 071](071-start-hints-follow-the-plan.md) and [ADR 112](112-start-shows-only-what-helps.md) (hints on Start behind one entry), and point 1 of [ADR 120](120-lifted-fun-fact.md) (the fun fact's place).

## Context

Start had two tiles about articles and one called "Na dziś" that did not say what was behind it. The owner wants a screen that shows different things at different moments, for example progress in one exercise, that is never boring and is filled most of the time.

## Decision

1. **The training stays on top.** The plan's other days open from a line under the button. After a workout the card says what was done and opens it.
2. **Under it the cards of the day**, picked on the device from the user's own workouts. They fill a phone screen: a chart alone, or two short cards about different things. What the moment asks for goes first:
   - before three workouts: how many are left to the first progress,
   - after today's workout: a new record,
   - after ten days without a workout: the weight from before the break; a lighter one only when the usual rule gives it (ADR 114),
   - two weaker workouts in a row: the calm note,
   - every fourth day: the fun fact about kilograms,
   - otherwise in turns, another one each day: today's target, a round weight that is close, a chart of a growing exercise, weeks in a row, more workouts than last month, kilograms of the last 30 days, all workouts so far.
3. **The last one is always there**, so with a history the place is never empty. The days of the fun fact do not count as turns, or some cards would never show.
4. **Two tiles below:** this week against the goal, and one thing to read. Between articles and during a workout the second one is the list. The weight joins only when it is missing today.
5. **During a workout** there are no cards of the day.
6. **Only real gains:** the chart compares the same exercise on the same machine and place, as records do.

## Alternatives considered

- One card that also replaces the training on a free day: the training would not have a fixed place.
- One card only: a short one left the lower part of the phone empty.
- All cards at once: more to read, and the same every day.
- Picking the card on the server: the app must work offline.

## Consequences

- No new data and no backend change.
- **Guardrail:** `shared/parity/dayCard.json` (every kind of card, and that each gets its turn), `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR 172 — Karty dnia na Starcie

Częściowo zastępuje [ADR 152](152-start-tiles.md) (jakie są kafelki i kiedy widać artykuł), [ADR 071](071-start-hints-follow-the-plan.md) i [ADR 112](112-start-shows-only-what-helps.md) (podpowiedzi na Starcie pod jednym wejściem) oraz punkt 1 z [ADR 120](120-lifted-fun-fact.md) (miejsce ciekawostki).

## Kontekst

Start miał dwa kafelki o artykułach i jeden „Na dziś”, który nie mówił, co jest pod spodem. Właściciel chce ekranu, który w różnych momentach pokazuje różne rzeczy, na przykład postęp w jednym ćwiczeniu, nigdy nie nudzi i przez większość czasu jest pełny.

## Decyzja

1. **Trening zostaje na górze.** Inne dni planu otwiera linijka pod przyciskiem. Po treningu karta mówi, co było zrobione, i go otwiera.
2. **Pod nim karty dnia**, wybierane na urządzeniu z własnych treningów. Wypełniają ekran telefonu: sam wykres albo dwie krótkie karty o różnych rzeczach. Najpierw to, co ważne w tej chwili:
   - przed trzema treningami: ile zostało do pierwszego postępu,
   - po dzisiejszym treningu: nowy rekord,
   - po dziesięciu dniach bez treningu: ciężar sprzed przerwy, a lżejszy tylko wtedy, gdy wynika ze zwykłej reguły (ADR 114),
   - dwa słabsze treningi z rzędu: spokojna uwaga,
   - co czwarty dzień: ciekawostka o kilogramach,
   - w inne dni po kolei, codziennie inna: cel na dziś, bliski okrągły ciężar, wykres rosnącego ćwiczenia, tygodnie z rzędu, więcej treningów niż miesiąc wcześniej, kilogramy z ostatnich 30 dni, wszystkie treningi od początku.
3. **Ostatnia jest zawsze**, więc przy jakiejkolwiek historii to miejsce nie jest puste. Dni ciekawostki nie liczą się do kolejki, bo inaczej niektóre karty nigdy by się nie pokazały.
4. **Niżej dwa kafelki:** ten tydzień względem celu i jedna rzecz do czytania. Między artykułami i w trakcie treningu drugi kafelek to lista. Waga dochodzi tylko wtedy, gdy dziś jej brakuje.
5. **W trakcie treningu** karty dnia nie ma.
6. **Tylko prawdziwy postęp:** wykres porównuje to samo ćwiczenie na tej samej maszynie i w tym samym miejscu, tak jak rekordy.

## Rozważone alternatywy

- Jedna karta, która w wolny dzień zastępuje też trening: trening nie miałby stałego miejsca.
- Tylko jedna karta: przy krótkiej dół telefonu był pusty.
- Wszystkie karty naraz: więcej czytania i codziennie to samo.
- Wybór karty na serwerze: aplikacja musi działać bez internetu.

## Konsekwencje

- Bez nowych danych i bez zmian w backendzie.
- **Zabezpieczenie:** `shared/parity/dayCard.json` (każdy rodzaj karty i to, że każda ma swoją kolej), `HomeScreen.test.tsx` w obu klientach.
