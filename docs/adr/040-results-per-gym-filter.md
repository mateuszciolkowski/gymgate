---
paths: [frontend/src/utils/gymResults.ts, mobile/src/domain/gymResults.ts, shared/parity/gymResults.json, frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx, mobile/src/features/stats/StatsExerciseScreen.tsx, frontend/src/features/stats/components/GymWeightsScreen.tsx, mobile/src/features/stats/GymWeightsScreen.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-18
---

# ADR-040 – Results per Gym: a Gym Filter, Not Separate Chart Series

## Context

Owner decision for #304 (2026-12-18): results of the same exercise at different gyms are shown with a gym filter ("Wszystkie" or one gym), not as separate series on one chart. Requests #351 (the exercise card lists the weights at each gym, even with one gym) and #335 (a screen in the Ćwiczenia tab with the weights at a chosen gym) build on it. ADR 035 already splits machine exercises into setups (gym + machine) and converts the Trend; this decision only adds the gym as a way to look at the same sessions.

## Decision

1. **The gym of a session** is the machine's gym (`GymMachine.gymId`; a deleted machine counts for nothing), else the workout's gym, else the default gym or the home gym of ADR 036 (the same rule as the setup of ADR 035), else "none" ("Bez siłowni"). Only COMPLETED workouts count.
2. **Filter** on the exercise screen: chips "Wszystkie" plus one per gym where the exercise has a session (newest session first), shown only with 2+ gyms. A gym keeps only the exercise's items at that gym before every per-exercise function runs, so the tiles, the Trend chart (converted within that gym, ADR 035 and 037) and the history read only those sessions. "Wszystkie" is today's behaviour. The filter applies to every exercise, free weights included (they are simply filtered by gym). The "Maszyny" tab and "Na siłowniach" always read every session.
3. **"Na siłowniach"** (#351), on the "Osiągnięcia" page: one card per gym, and per named machine for a machine-type exercise (CABLE, MACHINE, PLATE_LOADED), with the last set (heaviest set of the newest session, the "Ostatnio" rule) and the best set (heaviest, more reps on a tie, the earliest on a full tie), also with a single gym. A set without added weight reads "N powt.".
4. **"Ciężary na siłowniach"** (#335): an entry at the bottom of the Ćwiczenia tab opens a screen with the gyms that have results (no "Wszystkie"; the gym of the newest result is picked first) and the exercises done there, A-Z, each with the last and best set; a machine-type exercise has one row per named machine. Both clients compute it from the workouts on the device, so it works offline in the app.
5. The pure functions (`itemGym`, `exerciseGyms`, `workoutsAtGym`, `gymSetupResults`, `resultGyms`) exist in both clients and are pinned by `shared/parity/gymResults.json`. No backend or database change.

## Alternative considered

- Separate series per gym on one chart: unreadable with 3+ gyms, and values on different machines are not comparable without ADR 035's conversion.
- Hide the filter for free-weight exercises: fewer chips, but a user asking "what do I lift at gym X" wants it for every exercise, and the rule is the same for all of them.
- Group "Na siłowniach" by gym only: hides that "Wyciąg 1" and "Wyciąg 2" differ (#296).

## Consequences

- The "Osiągnięcia" page of an exercise is longer by one card per gym/machine.
- A workout without a gym is counted in the default or home gym, so adding or changing the default gym moves such workouts between filters (as it already does for machine setups).
- **Guardrail:** `shared/parity/gymResults.json` run by both client parity suites; `gymResults.test.tsx` (PWA) and the "gym filter and results per gym" tests in `mobile/src/features/stats/stats.test.tsx`.

<!-- PL -->

# ADR-040 – Wyniki per siłownia: filtr siłowni, nie osobne serie na wykresie

## Kontekst

Decyzja właściciela do #304 (2026-12-18): wyniki tego samego ćwiczenia na różnych siłowniach pokazujemy filtrem siłowni („Wszystkie” albo jedna siłownia), nie osobnymi seriami na jednym wykresie. Prośby #351 (karta ćwiczenia wylicza ciężary na każdej siłowni, także przy jednej) i #335 (ekran w zakładce Ćwiczenia z ciężarami na wybranej siłowni) opierają się na tym. ADR 035 dzieli już ćwiczenia maszynowe na ustawienia (siłownia + maszyna) i przelicza Trend; ta decyzja dodaje tylko siłownię jako sposób oglądania tych samych treningów.

## Decyzja

1. **Siłownia treningu** to siłownia maszyny (`GymMachine.gymId`; usunięta maszyna się nie liczy), inaczej siłownia treningu, inaczej siłownia domyślna albo główna z ADR 036 (ta sama reguła co ustawienie z ADR 035), inaczej „brak” („Bez siłowni”). Liczą się tylko ZAKOŃCZONE treningi.
2. **Filtr** na ekranie ćwiczenia: chipy „Wszystkie” i po jednym na siłownię, w której ćwiczenie ma trening (najnowszy trening pierwszy), widoczne tylko przy 2+ siłowniach. Siłownia zostawia tylko pozycje ćwiczenia z tej siłowni, zanim zadziała jakakolwiek funkcja liczona dla ćwiczenia, więc kafelki, wykres Trendu (przeliczony w obrębie tej siłowni, ADR 035 i 037) i historia czytają tylko te treningi. „Wszystkie” to dzisiejsze działanie. Filtr działa dla każdego ćwiczenia, także z wolnym ciężarem (po prostu filtruje po siłowni). Zakładka „Maszyny” i „Na siłowniach” zawsze czytają wszystkie treningi.
3. **„Na siłowniach”** (#351), na stronie „Osiągnięcia”: karta na siłownię i na nazwaną maszynę przy ćwiczeniu maszynowym (wyciąg, maszyna, maszyna na talerze), z ostatnią serią (najcięższa seria najnowszego treningu, jak „Ostatnio”) i najlepszą serią (najcięższa, przy remisie więcej powtórzeń, przy pełnym remisie najwcześniejsza), także przy jednej siłowni. Seria bez dodanego ciężaru to „N powt.”.
4. **„Ciężary na siłowniach”** (#335): wpis na dole zakładki Ćwiczenia otwiera ekran z siłowniami, które mają wyniki (bez „Wszystkie”; najpierw siłownia najnowszego wyniku), i ćwiczeniami tam robionymi, A-Z, każde z ostatnią i najlepszą serią; ćwiczenie maszynowe ma wiersz na nazwaną maszynę. Oba klienty liczą to z treningów na urządzeniu, więc w apce działa offline.
5. Czyste funkcje (`itemGym`, `exerciseGyms`, `workoutsAtGym`, `gymSetupResults`, `resultGyms`) są w obu klientach i przypięte przez `shared/parity/gymResults.json`. Bez zmian w backendzie i bazie.

## Rozważona alternatywa

- Osobne serie na siłownię na jednym wykresie: nieczytelne przy 3+ siłowniach, a wartości na różnych maszynach nie są porównywalne bez przeliczenia z ADR 035.
- Ukryć filtr przy ćwiczeniach z wolnym ciężarem: mniej chipów, ale kto pyta „co podnoszę na siłowni X”, chce tego dla każdego ćwiczenia, a reguła jest wszędzie ta sama.
- „Na siłowniach” tylko po siłowni: ukrywa, że „Wyciąg 1” i „Wyciąg 2” się różnią (#296).

## Konsekwencje

- Strona „Osiągnięcia” ćwiczenia jest dłuższa o kartę na siłownię/maszynę.
- Trening bez siłowni liczy się do siłowni domyślnej albo głównej, więc zmiana siłowni domyślnej przesuwa takie treningi między filtrami (jak już dzieje się z ustawieniami maszyn).
- **Zabezpieczenie:** `shared/parity/gymResults.json` uruchamiany przez oba zestawy parytetu; `gymResults.test.tsx` (PWA) i testy „gym filter and results per gym” w `mobile/src/features/stats/stats.test.tsx`.
