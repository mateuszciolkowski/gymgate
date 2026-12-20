---
paths: [frontend/src/utils/machineRatio.ts, mobile/src/domain/machineRatio.ts, shared/parity/machineRatio.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-17
---

# ADR-036 – Home Gym Counts Completed Workouts; Ratio Thresholds with Float Tolerance

## Context

Partly supersedes [ADR 035](035-gym-machines-ratio-on-device.md): in its rule 2, "the gym with the most workouts" becomes "the gym with the most completed workouts". The rest of ADR 035 stays.

Follow-up review of #304 (2026-12-17): each screen and each client counted the workouts it had at hand, and some of them included drafts, so an open draft in another gym could tip the home gym, and with it the setup of every workout without a gym, differently per screen and per client. Separately, the threshold checks compared float ratios: `1.1 / 1 - 1` is `0.10000000000000009`, so a sample exactly 10 % above the factor came out `rough`, and `|0.85 - 1|` is `0.15000000000000002`, so a weight exactly 15 % below the reference level matched no machine.

## Decision

1. **Home gym** (used for a workout without a gym when there is no default gym) = the gym with the most `COMPLETED` workouts, first in list order on a tie. Drafts and workouts in progress never count.
2. **Float tolerance.** Every threshold check in `machineRatio` (`OUTLIER_SHARE`, `SURE_SPREAD`, `MATCH_SHARE`, `JUMP_HEAVIER`, `JUMP_LIGHTER`) gets `1e-9` of slack, so a value exactly on an inclusive boundary is in and a value exactly on an exclusive one stays out. The constants themselves do not change.

## Alternative considered

- Count every workout, drafts included: the count would change while the user trains and differ between clients that see different drafts.
- Round ratios to a fixed number of decimals before comparing: hides the same error but changes the factors shown in the Maszyny tab and the parity values.

## Consequences

- A user without a default gym sees the same home gym on every screen and in both clients; a draft never moves past sessions to another setup.
- Boundary cases behave as the constants read ("within 10 %", "within 15 %").
- **Guardrail:** `shared/parity/machineRatio.json` — `homeGym` case "only completed workouts count: drafts do not tip it", `ratios` cases "exactly 10 % below/above the factor is still sure", `match` case "15 % below is in"; run by both client parity suites.

<!-- PL -->

# ADR-036 – Siłownia główna liczy zakończone treningi; progi przełożenia z tolerancją na liczby zmiennoprzecinkowe

## Kontekst

Częściowo zastępuje [ADR 035](035-gym-machines-ratio-on-device.md): w jego regule 2 „siłownia z największą liczbą treningów” zmienia się na „siłownię z największą liczbą zakończonych treningów”. Reszta ADR 035 zostaje.

Przegląd poprawek do #304 (2026-12-17): każdy ekran i każdy klient liczył treningi, które miał pod ręką, a niektóre wliczały szkice, więc otwarty szkic w innej siłowni mógł przestawić siłownię główną, a z nią ustawienie każdego treningu bez siłowni, inaczej na każdym ekranie i w każdym kliencie. Osobno: progi porównywały ilorazy zmiennoprzecinkowe: `1.1 / 1 - 1` to `0.10000000000000009`, więc próbka dokładnie 10 % powyżej współczynnika wychodziła `rough`, a `|0.85 - 1|` to `0.15000000000000002`, więc ciężar dokładnie 15 % poniżej poziomu odniesienia nie pasował do żadnej maszyny.

## Decyzja

1. **Siłownia główna** (dla treningu bez siłowni, gdy nie ma siłowni domyślnej) = siłownia z największą liczbą treningów `COMPLETED`, przy remisie pierwsza w kolejności listy. Szkice i trwające treningi nigdy się nie liczą.
2. **Tolerancja.** Każde porównanie z progiem w `machineRatio` (`OUTLIER_SHARE`, `SURE_SPREAD`, `MATCH_SHARE`, `JUMP_HEAVIER`, `JUMP_LIGHTER`) dostaje `1e-9` zapasu, więc wartość dokładnie na granicy włącznej mieści się, a dokładnie na granicy wyłącznej zostaje poza. Same stałe się nie zmieniają.

## Rozważona alternatywa

- Liczyć wszystkie treningi, ze szkicami: liczba zmieniałaby się w trakcie treningu i różniła między klientami, które widzą różne szkice.
- Zaokrąglać ilorazy do stałej liczby miejsc przed porównaniem: ukrywa ten sam błąd, ale zmienia współczynniki pokazywane na karcie Maszyny i wartości parytetu.

## Konsekwencje

- Użytkownik bez siłowni domyślnej widzi tę samą siłownię główną na każdym ekranie i w obu klientach; szkic nigdy nie przenosi dawnych sesji na inne ustawienie.
- Przypadki graniczne działają tak, jak brzmią stałe („w granicach 10 %”, „w granicach 15 %”).
- **Zabezpieczenie:** `shared/parity/machineRatio.json` — przypadek `homeGym` „only completed workouts count: drafts do not tip it”, przypadki `ratios` „exactly 10 % below/above the factor is still sure”, przypadek `match` „15 % below is in”; uruchamiane przez testy parytetu obu klientów.
