---
paths: [backend/prisma/schema.prisma, backend/src/modules/exercise/muscles.ts, backend/src/modules/exercise/exercise.service.ts, mobile/src/domain/muscles.ts, frontend/src/utils/muscles.ts, shared/parity/muscles.json, frontend/src/features/exercises/components/MusclePickerModal.tsx, mobile/src/features/exercises/MusclePickerModal.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-034 – Finer Arm and Calf Muscles; the Muscle Picker Opens One Body Part at a Time

## Context

Addendum to [ADR 029](029-exercise-equipment-families-detailed-muscles.md), which supersedes nothing. On 2026-12-16 (#304) the owner asked for muscle names in the remaining body parts ("biceps also has different muscles") and for a shorter body-part section in the muscle filter. After ADR 029 the parts Biceps, Triceps, Forearms and Calves still had one generic muscle each, and the picker listed every part with all its muscles, which made it long. User-made exercises already store the generic values in their detailed fields.

## Decision

- `MuscleGroup` gains `BICEPS_LONG`, `BICEPS_SHORT`, `BRACHIALIS` (part Biceps), `TRICEPS_LONG`, `TRICEPS_LATERAL`, `TRICEPS_MEDIAL` (Triceps), `BRACHIORADIALIS`, `WRIST_FLEXORS`, `WRIST_EXTENSORS` (Forearms), `GASTROCNEMIUS`, `SOLEUS`, `TIBIALIS` (Calves), added with `ALTER TYPE … ADD VALUE` only. The detailed list is 32 values.
- `BICEPS`, `TRICEPS`, `FOREARMS` and `CALVES` become legacy only, like `BACK` and `SHOULDERS`: `toLegacy` maps each new muscle to its old group, `fromLegacy` expands the old group to the muscles of its part, and old builds keep reading the same 20 groups.
- User rows are not rewritten. `exerciseMuscles` / `exercisePrimaryMuscles` run `fromLegacy` over the detailed fields too, so a generic value still stored there reads as its part's muscles (filter, search, alternatives, form). An old build resending the stored groups keeps the stored detailed fields as they are. `muscleLabel` of a legacy-only value is its body part's label.
- Built-in exercises get the fine muscles as admin data (one SQL update per row), with roles per movement (for example hammer curl: brachioradialis and brachialis main, the long head helping).
- The muscle picker (list filter and exercise form, both clients) shows the body parts as chips. A tap on a part with several muscles opens them below, one part at a time, with "Wszystkie mięśnie: <part>" picking the whole part; a part with one muscle toggles it directly. Picking and filtering work as before.

## Alternative considered

- Rewrite the user rows to the fine muscles in the migration (as ADR 029 did for `BACK` / `SHOULDERS`): the owner chose not to touch user data; expanding on read gives the same filter result.
- Keep the generic value as a pickable "whole biceps" muscle: two ways to say the same thing, and the filter would need to match a generic against each head anyway.

## Consequences

- An exercise saved with a generic part shows all of that part's muscles in the form; saving it stores them.
- Muscle load and the body map still read the legacy groups and need no change.
- **Guardrail:** `shared/parity/muscles.json` (fine muscles, legacy expansion in detailed fields) run in the backend, PWA and app; picker tests in `ExerciseList.test.tsx` / `EditExerciseScreen.test.tsx` (PWA) and `exercises.test.tsx` (app); `muscleFields.test.ts` for a stored generic value kept on resend.

---

<!-- PL -->

# ADR-034 – Dokładniejsze mięśnie ramion i łydek; wybór mięśni otwiera jedną partię naraz

## Kontekst

Uzupełnienie [ADR 029](029-exercise-equipment-families-detailed-muscles.md), niczego nie zastępuje. 2026-12-16 (#304) właściciel poprosił o nazwy mięśni w pozostałych partiach („biceps też ma różne mięśnie”) i o krótszą sekcję partii w filtrze mięśni. Po ADR 029 partie Biceps, Triceps, Przedramiona i Łydki miały nadal po jednym ogólnym mięśniu, a wybór pokazywał każdą partię ze wszystkimi mięśniami, przez co był długi. Ćwiczenia użytkowników mają już ogólne wartości zapisane w polach szczegółowych.

## Decyzja

- `MuscleGroup` dostaje `BICEPS_LONG`, `BICEPS_SHORT`, `BRACHIALIS` (partia Biceps), `TRICEPS_LONG`, `TRICEPS_LATERAL`, `TRICEPS_MEDIAL` (Triceps), `BRACHIORADIALIS`, `WRIST_FLEXORS`, `WRIST_EXTENSORS` (Przedramiona), `GASTROCNEMIUS`, `SOLEUS`, `TIBIALIS` (Łydki), dodane tylko przez `ALTER TYPE … ADD VALUE`. Lista szczegółowa ma 32 wartości.
- `BICEPS`, `TRICEPS`, `FOREARMS` i `CALVES` są odtąd tylko dla starych wersji, jak `BACK` i `SHOULDERS`: `toLegacy` zamienia każdy nowy mięsień na jego starą grupę, `fromLegacy` rozwija starą grupę do mięśni jej partii, a stare wersje dalej czytają te same 20 grup.
- Wiersze użytkowników nie są przepisywane. `exerciseMuscles` / `exercisePrimaryMuscles` przepuszczają przez `fromLegacy` także pola szczegółowe, więc zapisana tam ogólna wartość czyta się jako mięśnie jej partii (filtr, wyszukiwanie, alternatywy, formularz). Stara wersja, która odsyła zapisane grupy, zostawia zapisane pola szczegółowe bez zmian. `muscleLabel` wartości tylko dla starych wersji to nazwa jej partii.
- Ćwiczenia wbudowane dostają dokładne mięśnie jako dane admina (jedno zapytanie SQL na wiersz), z rolami według ruchu (np. uginanie młotkowe: ramienno-promieniowy i ramienny główne, głowa długa pomocnicza).
- Wybór mięśni (filtr listy i formularz ćwiczenia, oba klienty) pokazuje partie jako chipy. Dotknięcie partii z kilkoma mięśniami otwiera je poniżej, jedną partię naraz, a „Wszystkie mięśnie: <partia>” zaznacza całą partię; partia z jednym mięśniem przełącza go od razu. Zaznaczanie i filtrowanie działają jak wcześniej.

## Rozważana alternatywa

- Przepisać wiersze użytkowników na dokładne mięśnie w migracji (jak ADR 029 dla `BACK` / `SHOULDERS`): właściciel nie chce ruszać danych użytkowników; rozwijanie przy odczycie daje ten sam wynik filtra.
- Zostawić ogólną wartość jako mięsień do wyboru („cały biceps”): dwa sposoby na to samo, a filtr i tak musiałby dopasować ogólną wartość do każdej głowy.

## Konsekwencje

- Ćwiczenie zapisane z ogólną partią pokazuje w formularzu wszystkie mięśnie tej partii; zapis je utrwala.
- Obciążenie mięśni i mapa ciała dalej czytają stare grupy i nie wymagają zmian.
- **Zabezpieczenie:** `shared/parity/muscles.json` (dokładne mięśnie, rozwijanie starych wartości w polach szczegółowych) uruchamiany w backendzie, PWA i apce; testy wyboru w `ExerciseList.test.tsx` / `EditExerciseScreen.test.tsx` (PWA) i `exercises.test.tsx` (apka); `muscleFields.test.ts` dla ogólnej wartości zachowanej przy ponownym wysłaniu.
