---
paths: [frontend/src/utils/summaryStats.ts, mobile/src/domain/summaryStats.ts, frontend/src/utils/bodyWeight.ts, mobile/src/domain/bodyWeight.ts, shared/parity/bodyWeight.json, shared/parity/summaryStats.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-044 – Body Weight Is a Tile of the Treningi Summary Card

## Context

ADR 038 put a separate "Dodaj dzisiejszą wagę" button under the summary card on Treningi. The owner asked (19.12.2026) for the weight to be one of the three tiles of that card instead, showing the last logged weight, and chose to replace "Ten rok" with it.

## Decision

1. **A new stat `bodyWeight`** ("Waga ciała" in the picker, label "Waga" on the card) joins the stats the card offers; the default three are now "Ten tydzień", "Seria", "Waga". A choice already saved on a device is swapped once: "Ten rok" becomes "Waga" in the same place (`migrateSummaryStats`, a marker key makes it run once per device; fixture `summaryStats.json`, `migrate`), unless "Waga" is already chosen or "Ten rok" was not. "Ten rok" stays pickable and a later pick is kept.
2. **Tile text** is `weightTile(log, today)` in both clients (fixture `shared/parity/bodyWeight.json`, `tile`): the kg of the latest entry on or before today ("82,4 kg") and "dziś" when it is today's, else "ostatnio 17 gru" (with the year when it is not this year); with no entry "Dodaj" and "dzisiejszą wagę".
3. **Tapping the tile** opens the same entry as the old button (prefilled with the last weight, saves today's kg). Other tiles still open the stats picker. The separate button and its "Historia" link are gone; the history stays in the Waga screen (Ustawienia → Waga).
4. The setting "Przycisk wagi na ekranie Treningi" keeps its place: off, the tile still shows the weight but a tap opens the picker like the other tiles.
5. This supersedes only the "Dodaj dzisiejszą wagę" button on Treningi of ADR 038; everything else of it (storage, merge, stale rule) is unchanged.

## Alternative considered

- A fixed fourth element or a weight tile outside the picker: breaks the "three tiles of the same size" the owner asked for.
- Removing "Ten rok" from the picker: the owner asked to replace the default, not to take the stat away.

## Consequences

- A device whose saved choice had neither "Ten rok" nor "Waga" has no weight entry on Treningi until it picks "Waga ciała".
- **Guardrail:** `shared/parity/bodyWeight.json` (`tile`) and `shared/parity/summaryStats.json` run by both parity suites; `TrainingsScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-044 – Waga ciała to kafelek karty podsumowania na Treningach

## Kontekst

ADR 038 dodał osobny przycisk „Dodaj dzisiejszą wagę” pod kartą podsumowania na ekranie Treningi. Właściciel poprosił (19.12.2026), by waga była jednym z trzech kafelków tej karty i pokazywała ostatnio wpisaną wagę; wybrał zastąpienie „Ten rok”.

## Decyzja

1. **Nowa statystyka `bodyWeight`** („Waga ciała” w wyborze, podpis „Waga” na karcie) dołącza do statystyk karty; domyślne trzy to teraz „Ten tydzień”, „Seria”, „Waga”. Zapisany już wybór na urządzeniu jest raz podmieniany: „Ten rok” zamienia się w „Waga” na tym samym miejscu (`migrateSummaryStats`, klucz znacznika sprawia, że dzieje się to raz na urządzenie; fixture `summaryStats.json`, `migrate`), chyba że „Waga” już jest wybrana albo „Ten rok” nie był. „Ten rok” nadal można wybrać, a późniejszy wybór zostaje.
2. **Tekst kafelka** to `weightTile(log, today)` w obu klientach (fixture `shared/parity/bodyWeight.json`, `tile`): kg ostatniego wpisu z dnia dzisiejszego lub wcześniejszego („82,4 kg”) i „dziś”, gdy to dzisiejszy wpis, inaczej „ostatnio 17 gru” (z rokiem, gdy nie bieżący); bez wpisu „Dodaj” i „dzisiejszą wagę”.
3. **Dotknięcie kafelka** otwiera to samo okno co dawny przycisk (z ostatnią wagą, zapis dla dzisiaj). Pozostałe kafelki nadal otwierają wybór statystyk. Osobny przycisk i link „Historia” znikają; historia zostaje na ekranie Waga (Ustawienia → Waga).
4. Przełącznik „Przycisk wagi na ekranie Treningi” zostaje: wyłączony, kafelek nadal pokazuje wagę, ale dotknięcie otwiera wybór jak inne kafelki.
5. To zastępuje tylko przycisk „Dodaj dzisiejszą wagę” na Treningach z ADR 038; reszta (zapis, scalanie, reguła nieaktualności) bez zmian.

## Rozważona alternatywa

- Stały czwarty element albo kafelek wagi poza wyborem: łamie „trzy kafelki tego samego rozmiaru”, o które prosił właściciel.
- Usunięcie „Ten rok” z wyboru: właściciel prosił o zmianę domyślnego, nie o odebranie statystyki.

## Konsekwencje

- Urządzenie, którego zapisany wybór nie miał ani „Ten rok”, ani „Waga”, nie ma wpisu wagi na Treningach, dopóki nie wybierze „Waga ciała”.
- **Strażnik:** `shared/parity/bodyWeight.json` (`tile`) i `shared/parity/summaryStats.json` w obu zestawach parytetu; `TrainingsScreen.test.tsx` w obu klientach.
