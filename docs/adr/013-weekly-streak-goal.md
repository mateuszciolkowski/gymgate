---
paths: [frontend/src/utils/weeklyStreak.ts, mobile/src/domain/weeklyStreak.ts, shared/parity/weeklyStreak.json, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/progressionStore.ts, frontend/src/features/stats/components/StatsScreen.tsx, mobile/src/features/stats/StatsScreen.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-12
---

# ADR-013 – The Weekly Streak Counts Weeks That Reach a Goal Set on the Device

## Context

OQ-2 left open what counts as a streak week. The interim rule counted an ISO week (Monday-Sunday, device time zone) with at least one COMPLETED workout. In #222 the owner asked to set how many workouts a week they aim for, and on 2026-12-12 decided that the streak counts the weeks in which that goal was fully reached.

## Decision

- The user sets a weekly goal of 1-7 workouts in Settings ("Cel tygodniowy") in both clients. The default is 1, the interim rule, so nothing changes until a user picks a higher goal.
- A week is still ISO Monday-Sunday in the device time zone. It counts when it has at least `goal` COMPLETED workouts (by `workoutDate`; drafts never count). The streak is the run of counted weeks that ends with the current week if it already counts, otherwise with last week.
- The tile shows progress while the current week is open: "N z G w tym tygodniu" (prefixed with "Utrzymaj serię — " while a streak is running). With goal 1 it keeps the old texts.
- The goal lives on the device next to the progression settings (ADR 011): key `gymgate-weekly-goal`, PWA `localStorage`, app `expo-sqlite/kv-store`. No backend, schema or sync change.

## Alternative considered

- Store the goal on the account so it follows the user across devices: needs a migration, an API field and a synced column for one number. It stays device-level like the other settings; this can be revisited if users ask.
- A daily goal (the literal wording of #222): the owner chose weeks.

## Consequences

- A user who changes the goal sees past weeks re-evaluated against the new goal; history is not frozen per week.
- The goal does not follow the user to another device.
- **Guardrail:** `shared/parity/weeklyStreak.json` (goal cases, `hints`, `parse`) runs in both parity suites.

---

<!-- PL -->

# ADR-013 – Tygodniowa seria liczy tygodnie, w których osiągnięto cel ustawiony na urządzeniu

## Kontekst

OQ-2 zostawiało otwarte, co liczy się jako tydzień serii. Reguła tymczasowa liczyła tydzień ISO (poniedziałek–niedziela, strefa czasowa urządzenia) z co najmniej jednym treningiem ZAKOŃCZONYM. W #222 właściciel poprosił o ustawienie, ile treningów w tygodniu zakłada, a 2026-12-12 zdecydował, że seria liczy tygodnie, w których ten cel został w pełni zrealizowany.

## Decyzja

- Użytkownik ustawia cel tygodniowy 1–7 treningów w Ustawieniach („Cel tygodniowy”) w obu klientach. Domyślnie 1, czyli reguła tymczasowa, więc nic się nie zmienia, dopóki użytkownik nie wybierze wyższego celu.
- Tydzień to nadal ISO poniedziałek–niedziela w strefie czasowej urządzenia. Liczy się, gdy ma co najmniej `goal` treningów ZAKOŃCZONYCH (wg `workoutDate`; szkice nigdy się nie liczą). Seria to ciąg zaliczonych tygodni kończący się na bieżącym tygodniu, jeśli już jest zaliczony, w przeciwnym razie na zeszłym.
- Kafelek pokazuje postęp, dopóki bieżący tydzień trwa: „N z G w tym tygodniu” (z przedrostkiem „Utrzymaj serię — ”, gdy seria trwa). Przy celu 1 zostają dotychczasowe teksty.
- Cel jest zapisany na urządzeniu obok ustawień progresji (ADR 011): klucz `gymgate-weekly-goal`, PWA `localStorage`, aplikacja `expo-sqlite/kv-store`. Bez zmian w backendzie, schemacie i synchronizacji.

## Rozważana alternatywa

- Cel na koncie, żeby przechodził między urządzeniami: wymaga migracji, pola w API i synchronizowanej kolumny dla jednej liczby. Zostaje na urządzeniu jak pozostałe ustawienia; można wrócić do tematu, jeśli użytkownicy o to poproszą.
- Cel dzienny (dosłowne brzmienie #222): właściciel wybrał tygodnie.

## Konsekwencje

- Użytkownik, który zmieni cel, widzi poprzednie tygodnie ocenione według nowego celu; historia nie jest zamrażana per tydzień.
- Cel nie przechodzi na inne urządzenie użytkownika.
- **Zabezpieczenie:** `shared/parity/weeklyStreak.json` (przypadki z celem, `hints`, `parse`) działa w obu zestawach parytetu.
