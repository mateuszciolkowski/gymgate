---
paths: [frontend/src/features/workouts/components/HomeScreen.tsx, frontend/src/features/workouts/components/StartTile.tsx, frontend/src/features/knowledge/components/ArticleCard.tsx, frontend/src/utils/articles.ts, mobile/src/features/workouts/HomeScreen.tsx, mobile/src/ui/StartTile.tsx, mobile/src/features/knowledge/ArticleCard.tsx, mobile/src/domain/articles.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 152 — Start Is Today's Workout and Tiles

Partly supersedes: [ADR 112](112-start-shows-only-what-helps.md) (points 2 and 4: how the weight and the article look, and when there is an article), [ADR 071](071-start-hints-follow-the-plan.md) (hints as cards) and [ADR 076](076-plan-leads-into-the-workout.md) for Start only (the plan's other days as rows).

## Context

Start was a long column of cards that looked alike: other days, weight, hints, a fun fact and an article (#641). The article was there all the time, also just before a workout (#629). The owner chose layout B from three mockups, with the article as a slim strip.

## Decision

1. **Today's workout is the one big card.** Below it are tiles, two in a row, each one thing and one tap. An odd last tile takes the whole row.
2. **Tiles:** "Zobacz trening" (after today's workout), "Inny dzień planu" and "Podpowiedź" (before it, each opens a window with all of them), "Ciekawostka", "Waga" (only without today's entry), "Ćwiczenia" (only before the first workout) and always "Wiedza".
3. **During a workout** only "Waga" and "Wiedza" stay. The note on a drop and "Luźny trening" keep their own cards.
4. **One article, as a slim strip,** only when nobody is about to train: after today's workout, the day after one, or once the week has as many training days as the active plan. The shown article stays until it is read, and a new one comes at most once a week.
5. "Nowy trening" still lists the plan's other days as rows.

## Alternatives considered

- "Mój tydzień" (a week on top, a list below) and "Moja droga" (the plan as a path): not chosen by the owner.
- Asking for training days to know a free day: one more setting for a hint to read.

## Consequences

- Another day of the plan is two taps away instead of one.
- A free day is a guess. Someone who trains every second day sees an article the day after each workout.
- **Guardrail:** `timeToRead` and `start` in `shared/parity/articles.json`, `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR 152 — Start to dzisiejszy trening i kafelki

Częściowo zastępuje: [ADR 112](112-start-shows-only-what-helps.md) (punkty 2 i 4: wygląd wagi i artykułu oraz to, kiedy artykuł jest), [ADR 071](071-start-hints-follow-the-plan.md) (podpowiedzi jako karty) i, tylko na Starcie, [ADR 076](076-plan-leads-into-the-workout.md) (pozostałe dni planu jako wiersze).

## Kontekst

Start był długą kolumną podobnych kart: inne dni, waga, podpowiedzi, ciekawostka i artykuł (#641). Artykuł był widoczny zawsze, także tuż przed treningiem (#629). Właściciel wybrał układ B z trzech makiet, z artykułem jako wąskim paskiem.

## Decyzja

1. **Dzisiejszy trening to jedyna duża karta.** Pod nią są kafelki, po dwa w rzędzie, każdy to jedna rzecz i jedno dotknięcie. Nieparzysty ostatni kafelek zajmuje cały rząd.
2. **Kafelki:** „Zobacz trening” (po dzisiejszym treningu), „Inny dzień planu” i „Podpowiedź” (przed nim, każdy otwiera okno ze wszystkimi), „Ciekawostka”, „Waga” (tylko bez dzisiejszego wpisu), „Ćwiczenia” (tylko przed pierwszym treningiem) i zawsze „Wiedza”.
3. **W trakcie treningu** zostają tylko „Waga” i „Wiedza”. Notka o spadku i „Luźny trening” mają nadal własne karty.
4. **Jeden artykuł, jako wąski pasek,** tylko gdy nikt nie szykuje się do treningu: po dzisiejszym treningu, dzień po treningu albo gdy w tym tygodniu jest już tyle dni treningowych, ile ma aktywny plan. Pokazany artykuł zostaje do przeczytania, a nowy pojawia się najwyżej raz na tydzień.
5. „Nowy trening” nadal pokazuje pozostałe dni planu jako wiersze.

## Rozważone alternatywy

- „Mój tydzień” (tydzień na górze, lista niżej) i „Moja droga” (plan jako ścieżka): właściciel ich nie wybrał.
- Pytanie o dni treningowe, żeby znać dzień wolny: kolejne ustawienie dla samej propozycji czytania.

## Konsekwencje

- Inny dzień planu jest o dwa dotknięcia, a nie o jedno.
- Dzień wolny jest zgadywany. Kto trenuje co drugi dzień, widzi artykuł dzień po każdym treningu.
- **Zabezpieczenie:** `timeToRead` i `start` w `shared/parity/articles.json`, `HomeScreen.test.tsx` w obu klientach.
