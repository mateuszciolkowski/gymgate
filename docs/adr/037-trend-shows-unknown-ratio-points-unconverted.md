---
paths: [frontend/src/utils/machineRatio.ts, mobile/src/domain/machineRatio.ts, shared/parity/machineRatio.json, frontend/src/features/stats/components/StatsProgressChart.tsx, mobile/src/features/stats/StatsProgressChart.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-17
---

# ADR-037 – Trend Shows Workouts on a Setup with an Unknown Ratio, Unconverted and Marked

## Context

Partly supersedes [ADR 035](035-gym-machines-ratio-on-device.md): in its rule 7, "points with status `unknown` are left out and counted in a note" becomes "points with status `unknown` are shown unconverted and marked". The rest of ADR 035 and [ADR 036](036-home-gym-completed-workouts-ratio-float-tolerance.md) stay.

Owner decision for #304 (2026-12-17): leaving those points out made data silently vanish from Trend. After moving to another gym with a gap longer than the 21-day ratio window, every new workout sat on a setup with no ratio, so Trend stopped growing while the user kept training. A point in another scale, clearly marked, is better than a missing one.

## Decision

1. `convertSeries` returns three groups: converted `points`, `unknown` (a workout on one setup whose factor is unknown, with its raw value and its setup key) and the `skipped` count (no session, or the exercise on 2+ effective setups in one workout; still not shown).
2. The Trend chart in both clients draws `unknown` points as hollow dots in the muted theme colour, not joined to the line. They widen the axes only to fit; the line and its dots, the latest value and the tiles (best, progress) use the converted points only.
3. Scrubbing or hovering such a point adds "<maszyna · siłownia> · przelicznik nieznany" under the date and value.
4. The note under the chart reads "Puste kropki: N trening/treningi/treningów na maszynach bez znanego przełożenia, bez przeliczenia — patrz Maszyny." The note for skipped workouts stays as it was.

## Alternative considered

- Keep leaving them out (ADR 035): the problem above.
- Convert with a guessed factor (1, or the median of other exercises): pretends a precision the data does not have; priors already cover named machines where it is defensible.
- Join them to the line: one line in two scales reads as a jump in strength.

## Consequences

- Every completed workout of a machine-type exercise (except the mixed 2-setup ones) appears in Trend.
- Unknown points can sit far above or below the line; the hollow dot, the note and the scrub label say why.
- **Guardrail:** `shared/parity/machineRatio.json` `convert.expected.unknown`, run by both client parity suites; the machines test in `frontend/src/features/stats/components/StatsExerciseDetailScreen.test.tsx` and `mobile/src/features/stats/stats.test.tsx` (hollow dot, note, scrub label).

<!-- PL -->

# ADR-037 – Trend pokazuje treningi na ustawieniu o nieznanym przełożeniu, bez przeliczenia i oznaczone

## Kontekst

Częściowo zastępuje [ADR 035](035-gym-machines-ratio-on-device.md): w jego regule 7 „punkty ze statusem `unknown` są pomijane i policzone w notatce” zmienia się na „punkty ze statusem `unknown` są pokazywane bez przeliczenia i oznaczone”. Reszta ADR 035 i [ADR 036](036-home-gym-completed-workouts-ratio-float-tolerance.md) zostaje.

Decyzja właściciela do #304 (2026-12-17): pomijanie tych punktów sprawiało, że dane po cichu znikały z Trendu. Po przenosinach na inną siłownię z przerwą dłuższą niż 21-dniowe okno przełożenia każdy nowy trening trafiał na ustawienie bez przełożenia, więc Trend przestawał rosnąć, choć użytkownik dalej trenował. Punkt w innej skali, wyraźnie oznaczony, jest lepszy niż brakujący.

## Decyzja

1. `convertSeries` zwraca trzy grupy: przeliczone `points`, `unknown` (trening na jednym ustawieniu o nieznanym współczynniku, z surową wartością i kluczem ustawienia) oraz liczbę `skipped` (brak sesji albo ćwiczenie na 2+ efektywnych ustawieniach w jednym treningu; nadal niepokazywane).
2. Wykres Trendu w obu klientach rysuje punkty `unknown` jako puste kropki w wyciszonym kolorze motywu, niepołączone z linią. Poszerzają osie tylko tyle, by się zmieściły; linia i jej kropki, ostatnia wartość i kafelki (najlepszy, postęp) używają tylko przeliczonych punktów.
3. Przesunięcie palcem lub najechanie na taki punkt dodaje „<maszyna · siłownia> · przelicznik nieznany” pod datą i wartością.
4. Notatka pod wykresem brzmi „Puste kropki: N trening/treningi/treningów na maszynach bez znanego przełożenia, bez przeliczenia — patrz Maszyny.” Notatka o pominiętych treningach zostaje bez zmian.

## Rozważona alternatywa

- Dalej je pomijać (ADR 035): problem opisany wyżej.
- Przeliczać zgadywanym współczynnikiem (1 albo mediana z innych ćwiczeń): udaje precyzję, której dane nie mają; tam, gdzie to uzasadnione, nazwane maszyny już pokrywają wartości przyjęte z innych ćwiczeń.
- Łączyć je z linią: jedna linia w dwóch skalach wygląda jak skok siły.

## Konsekwencje

- Każdy zakończony trening ćwiczenia maszynowego (poza mieszanymi na 2 ustawieniach) pojawia się w Trendzie.
- Nieznane punkty mogą leżeć wysoko nad linią lub nisko pod nią; pusta kropka, notatka i etykieta przy przesuwaniu mówią dlaczego.
- **Zabezpieczenie:** `shared/parity/machineRatio.json` `convert.expected.unknown`, uruchamiane przez testy parytetu obu klientów; test maszyn w `frontend/src/features/stats/components/StatsExerciseDetailScreen.test.tsx` i `mobile/src/features/stats/stats.test.tsx` (pusta kropka, notatka, etykieta przy przesuwaniu).
