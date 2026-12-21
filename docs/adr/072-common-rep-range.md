---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/features/menu/components/ProgressionSettingsModal.tsx, mobile/src/features/settings/ProgressionSettingsModal.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-072 – One Common Rep Range Can Replace the Defaults by Exercise

Partly supersedes [ADR 028](028-rep-range-per-exercise.md), point 4, and [ADR 030](030-rep-range-by-equipment-and-similar-exercises.md), point 1.

## Context

Each exercise has a default rep range from its equipment and kind. The owner asked (#432, 21.12.2026) for a choice in the progress settings: by exercise, or one range such as 6–8 or 8–12.

## Decision

1. "Ustawienia sugestii" has "Zakres powtórzeń": "Wg ćwiczenia" (default, as before), 4–6, 6–8, 8–12 or 12–15.
2. Order: the exercise's own range, then the common one, then the default of ADR 030. Every reader goes through `exerciseRepRange`, so suggestions, hints, the exercise screen and the forms agree.
3. It lives on the device in the `progression` setting as `commonRange` (ADR 011). Missing or invalid = "Wg ćwiczenia". The old `repMin`/`repMax` stay unread: they hold values from before ADR 028 that would switch a range on by themselves.

## Alternative considered

- Free "from–to" fields: the owner asked for a choice of ranges; an odd range can still be set on an exercise.
- Reusing `repMin`/`repMax`: old stored values would change suggestions without the user asking.

## Consequences

- No backend, schema or sync change; the choice does not follow the user to another device.
- **Guardrail:** `shared/parity/progression.json` (`repRange`, `parse`, `settingDescriptions`) and the settings modal tests in both clients.

<!-- PL -->

# ADR-072 – Jeden wspólny zakres powtórzeń może zastąpić domyślne zakresy ćwiczeń

Częściowo zastępuje [ADR 028](028-rep-range-per-exercise.md), punkt 4, i [ADR 030](030-rep-range-by-equipment-and-similar-exercises.md), punkt 1.

## Kontekst

Każde ćwiczenie ma domyślny zakres powtórzeń według sprzętu i rodzaju. Właściciel poprosił (#432, 21.12.2026) o wybór w ustawieniach progresu: według ćwiczenia albo jeden zakres, np. 6–8 lub 8–12.

## Decyzja

1. „Ustawienia sugestii” mają „Zakres powtórzeń”: „Wg ćwiczenia” (domyślnie, jak dotąd), 4–6, 6–8, 8–12 albo 12–15.
2. Kolejność: własny zakres ćwiczenia, potem wspólny, potem domyślny z ADR 030. Każde miejsce korzysta z `exerciseRepRange`, więc sugestie, podpowiedzi, ekran ćwiczenia i formularze są zgodne.
3. Wybór jest na urządzeniu, w ustawieniu `progression` jako `commonRange` (ADR 011). Brak albo błędna wartość = „Wg ćwiczenia”. Dawne `repMin`/`repMax` zostają nieczytane: trzymają wartości sprzed ADR 028, które same włączyłyby zakres.

## Rozważana alternatywa

- Pola „od–do”: właściciel prosił o wybór zakresów; nietypowy zakres nadal można ustawić przy ćwiczeniu.
- Użycie `repMin`/`repMax`: dawne zapisane wartości zmieniłyby sugestie bez prośby użytkownika.

## Konsekwencje

- Bez zmian w backendzie, schemacie i synchronizacji; wybór nie przechodzi na inne urządzenie.
- **Zabezpieczenie:** `shared/parity/progression.json` (`repRange`, `parse`, `settingDescriptions`) i testy okna ustawień w obu klientach.
