---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/progressionStore.ts, frontend/src/features/menu/components/RepRangeModal.tsx, mobile/src/features/settings/RepRangeModal.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-028 – Each Exercise Has Its Own Rep Range, by Default from Its Kind

Partly superseded by [ADR 030](030-rep-range-by-equipment-and-similar-exercises.md).

## Context

Partly supersedes [ADR 011](011-progression-suggestions.md): its one device-wide rep range (`repMin`–`repMax`, default 8–12) is replaced by a range per exercise. The rest of ADR 011 stays.

Owner feedback #137, answered 2026-12-12: every exercise shows its default rep range, multi-joint 6–10 and single-joint 10–15, the user can change it, and progression suggestions use it. A squat and a lateral raise do not progress in the same range.

## Decision

1. The range of an exercise is the user's own one for that exercise, else 6–10 for a multi-joint exercise and 10–15 for a single-joint one (`exerciseRepRange`).
2. Multi-joint = at least two main muscle groups, not counting helpers (forearms, neck, hip flexors, obliques, adductors), so a curl (biceps + forearms) or a plank stays single-joint. Computed from the existing `muscleGroups`, no new field.
3. Own ranges live on the device in the same `progression` setting (`ranges`, by exercise id), like the rest of ADR 011. Saving the default range removes the own entry.
4. The range is shown and changed in the exercise details ("Zakres powtórzeń … Zmień"); "Ustawienia sugestii" no longer edits a range. The stored device-wide range is kept unread, so an older build still works with it.

## Alternative considered

- A field on the exercise in the backend (with sync): one range for everyone on a public exercise, or a per-user table; both need a migration and sync for a value only the suggestion uses. Device storage matches ADR 011.
- Keep the device-wide range as the fallback: the owner asked for defaults by kind; a single global range is what #137 complained about.

## Consequences

- No backend, schema or sync change. Own ranges do not follow the user to another device (as the other progression settings).
- The heuristic can misjudge an exercise; the user fixes it with an own range.
- **Guardrail:** `shared/parity/progression.json` `repRange` cases and the parse case with `ranges`, run by both clients' parity tests.

<!-- PL -->

# ADR-028 – Każde ćwiczenie ma własny zakres powtórzeń, domyślnie według rodzaju

Częściowo zastąpione przez [ADR 030](030-rep-range-by-equipment-and-similar-exercises.md).

## Kontekst

Częściowo zastępuje [ADR 011](011-progression-suggestions.md): jego jeden zakres powtórzeń na urządzeniu (`repMin`–`repMax`, domyślnie 8–12) zastępuje zakres dla każdego ćwiczenia. Reszta ADR 011 zostaje.

Uwaga właściciela #137, odpowiedź z 2026-12-12: każde ćwiczenie pokazuje domyślny zakres powtórzeń, złożone 6–10, izolowane 10–15, użytkownik może go zmienić, a sugestie progresu z niego korzystają. Przysiad i unoszenie bokiem nie idą do przodu w tym samym zakresie.

## Decyzja

1. Zakres ćwiczenia to własny zakres użytkownika dla tego ćwiczenia, a bez niego 6–10 dla ćwiczenia złożonego i 10–15 dla izolowanego (`exerciseRepRange`).
2. Złożone = co najmniej dwie główne grupy mięśni, nie licząc pomocniczych (przedramiona, szyja, zginacze bioder, skośne brzucha, przywodziciele), więc uginanie (biceps + przedramiona) czy plank zostają izolowane. Liczone z istniejących `muscleGroups`, bez nowego pola.
3. Własne zakresy są na urządzeniu w tym samym ustawieniu `progression` (`ranges`, po id ćwiczenia), jak reszta ADR 011. Zapis zakresu domyślnego usuwa własny wpis.
4. Zakres widać i zmienia się w szczegółach ćwiczenia („Zakres powtórzeń … Zmień”); „Ustawienia sugestii” nie edytują już zakresu. Zapisany zakres na urządzeniu zostaje nieczytany, więc starsza wersja nadal z nim działa.

## Rozważona alternatywa

- Pole ćwiczenia w backendzie (z synchronizacją): jeden zakres dla wszystkich przy publicznym ćwiczeniu albo tabela na użytkownika; obie wymagają migracji i synchronizacji dla wartości, której używa tylko sugestia. Zapis na urządzeniu pasuje do ADR 011.
- Zostawić zakres z urządzenia jako zapasowy: właściciel prosił o domyślne według rodzaju; jeden wspólny zakres to właśnie to, na co skarży się #137.

## Konsekwencje

- Bez zmian w backendzie, schemacie i synchronizacji. Własne zakresy nie przechodzą na inne urządzenie (jak pozostałe ustawienia progresu).
- Heurystyka może źle ocenić ćwiczenie; użytkownik poprawia to własnym zakresem.
- **Zabezpieczenie:** przypadki `repRange` i przypadek parsowania z `ranges` w `shared/parity/progression.json`, uruchamiane przez testy parytetu obu klientów.
