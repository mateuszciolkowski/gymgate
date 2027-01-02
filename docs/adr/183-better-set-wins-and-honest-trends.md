---
paths: [backend/src/modules/workout/workout.repository.ts, frontend/src/utils/strengthMetrics.ts, mobile/src/domain/strengthMetrics.ts, mobile/src/domain/stats.ts, frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 183 — The Better Set Wins, and Trends Can Go Down

Supersedes in part: [ADR 143](143-weaker-note-waits.md) (what a weaker workout is).

## Context

An audit found numbers that did not match the training: after 100 kg × 5 and 100 kg × 8 the record said × 5, the strength change could never be negative, a workout yesterday evening was "dziś" in the morning, and "Ostatnio słabiej" came to people who took less weight for more repetitions. The owner asked to fix them all (2027-01-02).

## Decision

1. At the same weight more repetitions win: in a workout's best set ("Ostatnio") and in the record. On a full tie the earliest workout keeps the record.
2. The strength change compares the best of the last 4 (12) weeks with the 4 (12) weeks before them, or with the last workout before those. It can be a minus; without workouts in the last weeks nothing is shown.
3. "Ostatni raz" counts calendar days.
4. "Ostatnio słabiej" needs a lower estimated maximum too, not only a lower weight.
5. "Ostatnie 30 dni" are 30 days, not the calendar month, and warm-ups do not count in the muscle chart (as ADR 154 says).

## Alternative considered

- Comparing with the best result ever: after a long break it would be a minus for months, and it says the same as the record tile.

## Consequences

- Stats stored on the server change with the next finished or edited workout with the exercise; both clients count their own from the workouts they hold.
- **Guardrail:** `exerciseInsights.json`, `homeHints.json`, `liftedKg.json`, `weeklyCharts.json`, `stats.test.ts`, `localExerciseStats.test.ts`, `workout.repository.test.ts`.

---

<!-- PL -->

# ADR 183 — Wygrywa lepsza seria, a trend może spaść

Częściowo zastępuje: [ADR 143](143-weaker-note-waits.md) (czym jest słabszy trening).

## Kontekst

Audyt znalazł liczby niezgodne z treningiem: po 100 kg × 5 i 100 kg × 8 rekord mówił × 5, zmiana siły nigdy nie mogła być ujemna, trening z wczorajszego wieczora był rano „dziś”, a „Ostatnio słabiej” widział ktoś, kto wziął mniej kilogramów na więcej powtórzeń. Właściciel poprosił o poprawienie wszystkich (2027-01-02).

## Decyzja

1. Przy tym samym ciężarze wygrywa więcej powtórzeń: w najlepszej serii treningu („Ostatnio”) i w rekordzie. Przy pełnym remisie rekord zostaje przy najwcześniejszym treningu.
2. Zmiana siły porównuje najlepszy wynik z ostatnich 4 (12) tygodni z 4 (12) tygodniami przed nimi albo z ostatnim treningiem sprzed tamtych. Może być ujemna; bez treningów w ostatnich tygodniach nic nie pokazuje.
3. „Ostatni raz” liczy dni kalendarzowe.
4. „Ostatnio słabiej” wymaga też niższego szacowanego maksimum, nie tylko mniejszego ciężaru.
5. „Ostatnie 30 dni” to 30 dni, a nie miesiąc z kalendarza, a rozgrzewka nie liczy się w wykresie partii (jak mówi ADR 154).

## Rozważana alternatywa

- Porównanie z najlepszym wynikiem w ogóle: po długiej przerwie byłby minus przez miesiące, a to samo mówi kafelek rekordu.

## Konsekwencje

- Statystyki zapisane na serwerze zmienią się przy następnym zakończonym albo zmienionym treningu z tym ćwiczeniem; oba klienty liczą swoje z treningów, które mają.
- **Zabezpieczenie:** `exerciseInsights.json`, `homeHints.json`, `liftedKg.json`, `weeklyCharts.json`, `stats.test.ts`, `localExerciseStats.test.ts`, `workout.repository.test.ts`.
