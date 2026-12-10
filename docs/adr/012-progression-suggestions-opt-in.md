---
paths: [frontend/src/utils/progression.ts, frontend/src/utils/progressionStore.ts, mobile/src/domain/progression.ts, mobile/src/features/settings/progressionStore.ts, shared/parity/progression.json, frontend/src/features/workouts/components/workout-detail/SuggestionChips.tsx, mobile/src/features/workouts/SuggestionChips.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-10
---

# ADR-012 – Progression Suggestions Are Opt-In

## Context

ADR 011 (#125) shows the "Jak ostatnio" and "Sugerowane" chips whenever a set is drafted. The owner asked in #138 that suggesting be an option chosen in the menu, off by default. This amends only the UI point of ADR 011 (chips always shown); the rule, the counted sets, the rep range and the device-level storage of ADR 011 stay as they are.

## Decision

- The device-level `progression` settings (ADR 011) get a flag `enabled`, default `false`; a missing or non-boolean value reads as `false`. Same storage as the rest (PWA `localStorage`, app `expo-sqlite/kv-store`), so no backend, schema or sync change.
- Menu (PWA) / Settings (app): a switch "Sugestie progresu". The rep-range and counted-sets entry ("Ustawienia sugestii") is shown only while the switch is on.
- Off: the "Sugerowane" chip is not shown; "Jak ostatnio" stays (it is not a suggestion, only the last values), still only when the exercise has a previous session. On: as in ADR 011.
- `shared/parity/progression.json` `parse` cases cover `enabled`.

## Alternative considered

- Hide both chips when off: "Jak ostatnio" is not progression advice and the request was about suggesting, so it stays.
- Store the flag on the account: needs a migration and sync for one boolean; kept device-level like the other progression settings.

## Consequences

- Existing users see no "Sugerowane" until they switch it on; their stored range is kept.
- The flag does not follow the user to another device.

---

<!-- PL -->

# ADR-012 – Sugestie progresu są opcją do włączenia

## Kontekst

ADR 011 (#125) pokazuje przyciski „Jak ostatnio” i „Sugerowane” zawsze przy szkicu serii. Właściciel poprosił w #138, żeby sugerowanie było opcją wybieraną w menu, domyślnie wyłączoną. Zmienia to tylko punkt UI z ADR 011 (przyciski zawsze widoczne); reguła, liczone serie, zakres powtórzeń i zapis na urządzeniu z ADR 011 zostają.

## Decyzja

- Ustawienia `progression` na urządzeniu (ADR 011) dostają flagę `enabled`, domyślnie `false`; brak albo wartość nie-logiczna oznacza `false`. Ten sam zapis co reszta (PWA `localStorage`, aplikacja `expo-sqlite/kv-store`), więc bez zmian w backendzie, schemacie i synchronizacji.
- Menu (PWA) / Ustawienia (aplikacja): przełącznik „Sugestie progresu”. Wpis z zakresem powtórzeń i liczonymi seriami („Ustawienia sugestii”) jest widoczny tylko przy włączonym przełączniku.
- Wyłączone: przycisk „Sugerowane” nie jest pokazywany; „Jak ostatnio” zostaje (to nie sugestia, tylko ostatnie wartości), nadal tylko gdy ćwiczenie ma poprzednią sesję. Włączone: jak w ADR 011.
- Przypadki `parse` w `shared/parity/progression.json` obejmują `enabled`.

## Rozważana alternatywa

- Ukrycie obu przycisków przy wyłączeniu: „Jak ostatnio” nie jest radą progresji, a prośba dotyczyła sugerowania, więc zostaje.
- Flaga na koncie: wymaga migracji i synchronizacji dla jednego boolean; zostaje na urządzeniu jak pozostałe ustawienia progresji.

## Konsekwencje

- Obecni użytkownicy nie zobaczą „Sugerowane”, dopóki tego nie włączą; zapisany zakres zostaje.
- Flaga nie przechodzi na inne urządzenie użytkownika.
