---
paths: [frontend/src/utils/progression.ts, frontend/src/utils/progressionStore.ts, mobile/src/domain/progression.ts, mobile/src/features/settings/progressionStore.ts, shared/parity/progression.json, frontend/src/features/workouts/components/workout-detail/SuggestionChips.tsx, mobile/src/features/workouts/SuggestionChips.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-08
---

# ADR-011 – Progression Suggestions Use Double Progression with Device-Level Settings

Partly superseded by [ADR 028](028-rep-range-per-exercise.md).

## Context

#125 asks for a suggestion when adding a set: "jak ostatnio" or a suggested weight × reps, to help the user progress. The research note `docs/research/progression-suggestions.md` compared double progression, effort ratings (RIR) and an e1RM percentage. The owner answered its questions on 2026-12-08: the rep range is chosen in the settings, the counted sets are configurable with the heaviest sets as the default, the weight step is 2.5 kg until #126, bodyweight exercises get one more rep, and a worse session never lowers the weight.

## Decision

- Rule: double progression over the sets of the previous session of the exercise. If every counted set reached the top of the range, suggest one weight step more and the bottom of the range; otherwise the same weight and one more rep, capped at the top. Bodyweight (0 kg): one more rep. The weight is never lowered.
- Counted sets: `heaviest` (only the sets at the top weight of that session, so warm-ups do not block progress) by default, or `all`.
- Settings: `repMin`, `repMax` (default 8–12, 1–50) and `countedSets`, stored on the device under the key `progression` (PWA `localStorage`, app `expo-sqlite/kv-store`), like the theme. Invalid or missing values fall back to the defaults.
- Weight step: 2.5 kg for everything until #126 adds equipment and gyms.
- UI: when a new set is drafted, two chips "Jak ostatnio" and "Sugerowane" fill the draft; they are hidden when both values are equal or there is no previous session.
- The same pure function lives in both clients and is checked by `shared/parity/progression.json`.

## Alternative considered

- RIR per set: most accurate, but needs a new synced column and one more input per set; kept as a possible later refinement.
- e1RM percentage: no new input, but Epley is unreliable for high reps and machines and its jumps are hard to explain.
- Settings on the account (backend column plus sync): would follow the user across devices, but needs a migration, sync trigger and API change for two numbers and a flag; device-level storage matches how the theme already works.

## Consequences

- No backend, schema or sync change; the feature works offline in both clients.
- Settings do not follow the user to another device; moving them to the account later is an additive change.
- #126 replaces the fixed 2.5 kg step (`WEIGHT_STEP_KG`, marked `TODO(#126)`).
- **Guardrail:** `shared/parity/progression.json`, run by `frontend/src/utils/parity.test.ts` and `mobile/src/domain/parity.test.ts`; a change to the rule changes the fixture first.

---

<!-- PL -->

# ADR-011 – Sugestie progresu: podwójna progresja z ustawieniami na urządzeniu

Częściowo zastąpione przez [ADR 028](028-rep-range-per-exercise.md).

## Kontekst

#125 prosi o podpowiedź przy dodawaniu serii: „jak ostatnio” albo sugerowany ciężar × powtórzenia, żeby pomóc w progresie. Notatka z researchu `docs/research/progression-suggestions.md` porównała podwójną progresję, ocenę wysiłku (RIR) i procent e1RM. Właściciel odpowiedział na jej pytania 2026-12-08: zakres powtórzeń wybiera się w ustawieniach, liczone serie są konfigurowalne, a domyślnie liczą się najcięższe, krok ciężaru to 2,5 kg do czasu #126, ćwiczenia z masą ciała dostają jedno powtórzenie więcej, a gorsza sesja nigdy nie obniża ciężaru.

## Decyzja

- Reguła: podwójna progresja na seriach z poprzedniej sesji ćwiczenia. Jeśli każda liczona seria doszła do górnej granicy zakresu, sugerujemy jeden krok ciężaru więcej i dolną granicę; w przeciwnym razie ten sam ciężar i jedno powtórzenie więcej, najwyżej do górnej granicy. Masa ciała (0 kg): jedno powtórzenie więcej. Ciężar nigdy nie jest obniżany.
- Liczone serie: domyślnie `heaviest` (tylko serie z najwyższym ciężarem tej sesji, więc rozgrzewka nie blokuje progresu) albo `all`.
- Ustawienia: `repMin`, `repMax` (domyślnie 8–12, zakres 1–50) i `countedSets`, zapisane na urządzeniu pod kluczem `progression` (PWA `localStorage`, aplikacja `expo-sqlite/kv-store`), tak jak motyw. Błędne albo brakujące wartości wracają do domyślnych.
- Krok ciężaru: 2,5 kg dla wszystkiego, dopóki #126 nie doda sprzętu i siłowni.
- UI: przy szkicu nowej serii dwa przyciski „Jak ostatnio” i „Sugerowane” wypełniają szkic; są ukryte, gdy obie wartości są równe albo nie ma poprzedniej sesji.
- Ta sama czysta funkcja jest w obu klientach i sprawdza ją `shared/parity/progression.json`.

## Rozważana alternatywa

- RIR przy każdej serii: najdokładniejsze, ale wymaga nowej synchronizowanej kolumny i jednego pola więcej przy serii; zostaje jako możliwe późniejsze doprecyzowanie.
- Procent e1RM: bez nowego pola, ale wzór Epleya jest niepewny przy wielu powtórzeniach i na maszynach, a jego skoki trudno wyjaśnić.
- Ustawienia na koncie (kolumna w backendzie plus synchronizacja): szłyby za użytkownikiem na inne urządzenia, ale wymagają migracji, wyzwalacza synchronizacji i zmiany API dla dwóch liczb i flagi; zapis na urządzeniu pasuje do tego, jak już działa motyw.

## Konsekwencje

- Bez zmian w backendzie, schemacie i synchronizacji; funkcja działa offline w obu klientach.
- Ustawienia nie przechodzą na inne urządzenie użytkownika; przeniesienie ich na konto to później zmiana addytywna.
- #126 zastąpi stały krok 2,5 kg (`WEIGHT_STEP_KG`, oznaczony `TODO(#126)`).
- **Zabezpieczenie:** `shared/parity/progression.json`, uruchamiany przez `frontend/src/utils/parity.test.ts` i `mobile/src/domain/parity.test.ts`; zmiana reguły zaczyna się od zmiany fixture'u.
