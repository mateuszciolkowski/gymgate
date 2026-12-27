---
paths: [frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, frontend/src/features/knowledge/**, mobile/src/features/knowledge/**, frontend/src/features/stats/components/AchievementsSection.tsx, mobile/src/features/stats/AchievementsSection.tsx, frontend/src/utils/articles.ts, mobile/src/domain/articles.ts, shared/parity/articles.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 112 — Start Shows Only What Helps Today; Achievements Move to Statystyki, Articles Come In

Partly supersedes ADR 056 and 062 (the card on Start), 061 (where today's weight is asked for) and 100 (the survey can be turned off).

## Context

The owner reported that "Twoje osiągnięcia" on Start only takes space, that smart hints are good, and that a link to checked, short texts about training would be worth more: how to build a plan, how to do exercises, what to look at (#579). The plan survey could not be skipped (#578).

## Decision

1. **"Twoje osiągnięcia" is the first card of Statystyki.** The tiles, the picker and the saved choice stay as they were. The default tiles are the week, the records of the month and the last record, because Statystyki already shows the streak and the year right below.
2. **Start asks for today's weight only when it is missing** and weight tracking is on: one row, "Dzisiejsza waga". Once logged it is gone.
3. **"Pomiń" on the survey** hides the plan proposal for good on this device, per account. The ready plans stay in Plany.
4. **"Warto wiedzieć" on Start** proposes one article not opened yet. When all were opened, the card is gone. All of them are always in Ustawienia, "Wiedza o treningu".
5. **The articles live in both clients' code**, so they open without internet and change through review. Every claim from research has its source linked under the article; practical advice is worded as advice. The text says it is not medical advice.

## Alternatives considered

- An external blog: needs a site, internet and an editor, and takes the user out of the app.
- Articles in the database with an admin editor: worth it once someone writes them regularly. Six texts do not need it.

## Consequences

- A new or changed text reaches the app only with a new build.
- What was read is kept on the device, so a second device proposes the articles again.
- The set and form of the articles is an interim choice: OQ-6.
- **Guardrail:** `shared/parity/articles.json`, `HomeScreen.test.tsx`, `AchievementsSection.test.tsx` and `knowledge.test.tsx` in both clients.

---

<!-- PL -->

# ADR 112 — Start pokazuje tylko to, co pomaga dziś; osiągnięcia są w Statystykach, a na Start wchodzą artykuły

Częściowo zastępuje ADR 056 i 062 (karta na Starcie), 061 (gdzie pytamy o dzisiejszą wagę) i 100 (ankietę można wyłączyć).

## Kontekst

Właściciel zgłosił, że „Twoje osiągnięcia” na Starcie tylko zabierają miejsce, że inteligentne podpowiedzi są dobre i że więcej dałby link do sprawdzonych, krótkich tekstów o treningu: jak ułożyć plan, jak robić ćwiczenia, na co patrzeć (#579). Ankiety o plan nie dało się pominąć (#578).

## Decyzja

1. **„Twoje osiągnięcia” to pierwsza karta w Statystykach.** Kafelki, okno wyboru i zapisany wybór zostają bez zmian. Domyślne kafelki to tydzień, rekordy miesiąca i ostatni rekord, bo serię i rok Statystyki pokazują tuż niżej.
2. **Start pyta o dzisiejszą wagę tylko wtedy, gdy jej brakuje**, a zapisywanie wagi jest włączone: jeden wiersz „Dzisiejsza waga”. Po zapisaniu znika.
3. **„Pomiń” w ankiecie** chowa propozycję planu na stałe na tym urządzeniu, osobno dla konta. Gotowe plany są dalej w Planach.
4. **„Warto wiedzieć” na Starcie** proponuje jeden nieotwarty jeszcze artykuł. Gdy wszystkie były otwarte, karty nie ma. Całość jest zawsze w Ustawieniach, „Wiedza o treningu”.
5. **Artykuły są w kodzie obu klientów**, więc otwierają się bez internetu, a zmiany przechodzą przez przegląd. Każde twierdzenie z badań ma pod artykułem link do źródła; rady praktyczne są napisane jako rady. Tekst mówi, że to nie porada lekarska.

## Rozważone alternatywy

- Zewnętrzny blog: wymaga strony, internetu i redaktora, a użytkownik wychodzi z aplikacji.
- Artykuły w bazie z edytorem dla admina: warto, gdy ktoś będzie je pisał regularnie. Sześć tekstów tego nie potrzebuje.

## Konsekwencje

- Nowy albo zmieniony tekst trafia do apki dopiero z nowym buildem.
- To, co przeczytane, zapisuje się na urządzeniu, więc drugie urządzenie zaproponuje artykuły jeszcze raz.
- Zestaw i forma artykułów to decyzja tymczasowa: OQ-6.
- **Zabezpieczenie:** `shared/parity/articles.json`, `HomeScreen.test.tsx`, `AchievementsSection.test.tsx` i `knowledge.test.tsx` w obu klientach.
