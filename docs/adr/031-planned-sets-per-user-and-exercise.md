---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/progressionStore.ts, frontend/src/features/menu/components/ProgressionSettingsModal.tsx, mobile/src/features/settings/ProgressionSettingsModal.tsx, frontend/src/features/menu/components/RepRangeModal.tsx, mobile/src/features/settings/RepRangeModal.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-031 – Planned Sets: a User Default and an Own Count per Exercise, on the Device

## Context

Owner feedback on #304, 2026-12-16: each user picks how many working sets they usually do (2, 3, 4…), can change it for one exercise, sees the progress on the workout card, and the progression assistant counts with it. Until now the assistant stopped suggesting an extra set at four working sets for everyone ([ADR 020](020-progression-assistant-only-when-more.md)).

## Decision

1. The `progression` device setting gains `defaultSets` (1–10, default 3) and `sets` (own counts by exercise id), parsed like `ranges` ([ADR 028](028-rep-range-per-exercise.md)); invalid entries are dropped.
2. `exerciseTargetSets(id, settings)`: the own count, else `defaultSets`. It is shown with the rep range on the exercise screen ("3 serie × 6–8 powt.") and changed in the same window; the workout card shows "1/3 serie".
3. The extra-set advice stops one set above the planned count (`last.count <= targetSets`); with the default 3 this is the old limit of four.

## Alternative considered

- A field on the plan item: sets would differ per plan and need a migration and sync; the owner asked for a personal habit, not a plan property.
- A server-side user setting: follows the user across devices, but needs a table and sync for a value only the device's assistant reads; the other progression settings live on the device.

## Consequences

- Like own rep ranges, set counts do not follow the user to another device.
- Old builds ignore the new keys and keep the limit of four.
- **Guardrail:** `shared/parity/progression.json` (`parse` with `defaultSets`/`sets`, `targetSets`, `advice` cases with `targetSets`), run by both clients.

<!-- PL -->

# ADR-031 – Planowane serie: domyślna liczba użytkownika i własna dla ćwiczenia, na urządzeniu

## Kontekst

Uwaga właściciela do #304 z 2026-12-16: każdy użytkownik wybiera, ile serii roboczych zwykle robi (2, 3, 4…), może to zmienić dla jednego ćwiczenia, widzi postęp na karcie w treningu, a asystent progresu z tego korzysta. Dotąd asystent przestawał proponować dodatkową serię przy czterech seriach roboczych, dla wszystkich ([ADR 020](020-progression-assistant-only-when-more.md)).

## Decyzja

1. Ustawienie `progression` na urządzeniu dostaje `defaultSets` (1–10, domyślnie 3) i `sets` (własne liczby po id ćwiczenia), czytane jak `ranges` ([ADR 028](028-rep-range-per-exercise.md)); błędne wpisy są pomijane.
2. `exerciseTargetSets(id, settings)`: własna liczba, a bez niej `defaultSets`. Widać ją z zakresem powtórzeń na ekranie ćwiczenia („3 serie × 6–8 powt.”) i zmienia się w tym samym oknie; karta w treningu pokazuje „1/3 serie”.
3. Propozycja dodatkowej serii kończy się jedną serię ponad planowaną liczbą (`last.count <= targetSets`); przy domyślnych 3 to dawny limit czterech.

## Rozważona alternatywa

- Pole pozycji planu: serie różniłyby się między planami i wymagały migracji oraz synchronizacji; właściciel prosił o osobisty nawyk, nie o cechę planu.
- Ustawienie użytkownika na serwerze: idzie za użytkownikiem na inne urządzenia, ale wymaga tabeli i synchronizacji dla wartości, którą czyta tylko asystent na urządzeniu; pozostałe ustawienia progresu są na urządzeniu.

## Konsekwencje

- Jak własne zakresy, liczby serii nie przechodzą na inne urządzenie.
- Starsze wersje pomijają nowe klucze i zostają przy limicie czterech.
- **Zabezpieczenie:** `shared/parity/progression.json` (`parse` z `defaultSets`/`sets`, `targetSets`, przypadki `advice` z `targetSets`), uruchamiane przez oba klienty.
