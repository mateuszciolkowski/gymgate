---
paths: [backend/prisma/schema.prisma, backend/src/modules/exercise/muscles.ts, backend/src/modules/exercise/exercise.service.ts, backend/src/modules/exercise/exercise.schema.ts, backend/src/modules/sync/sync.schema.ts, backend/src/modules/sync/sync.service.ts, backend/src/modules/sync/sync.pull.repository.ts, mobile/src/db/schema.ts, mobile/src/domain/muscles.ts, frontend/src/utils/muscles.ts, shared/parity/muscles.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-029 – Exercises Carry Equipment, a Family and Detailed Muscles; the Body Part Is Derived

## Context

Extends [ADR 017](017-primary-muscle-groups.md). The owner decided on 2026-12-16 (#304): every exercise names its equipment (free weight, stack machine, plate-loaded machine, cable, bodyweight); the same movement on other equipment is a separate exercise linked to it as one family ("other versions"); muscles get finer (front, side and rear delts; upper, middle and lower chest; back without a generic "back"; gluteus medius), while a beginner still sees plain body parts (Barki, Plecy, Nogi…). The body part is always computed from the muscle, never entered. Installed app builds cannot be force-updated and read `muscleGroups` / `primaryMuscleGroups` with the 20 old values only.

## Decision

- `MuscleGroup` gains `UPPER_CHEST`, `LOWER_CHEST`, `FRONT_DELTS`, `SIDE_DELTS`, `REAR_DELTS`, `GLUTE_MEDIUS`. The detailed list is 24 values; `BACK` and `SHOULDERS` are legacy only.
- `Exercise` gains `muscles` and `primaryMuscles` (detailed, `MuscleGroup[]`, same subset rule as ADR 017), `equipment` (`Equipment?`: `FREE_WEIGHT`, `MACHINE`, `PLATE_LOADED`, `CABLE`, `BODYWEIGHT`) and `familyId` (`String?`; exercises with the same value are versions of one movement).
- `muscleGroups` / `primaryMuscleGroups` stay and are always derived by the server from the detailed fields (`toLegacy`: upper/lower chest → `CHEST`, delts → `SHOULDERS`, gluteus medius → `GLUTES`, the rest unchanged). A write with legacy fields only (an old build) sets the detailed ones with `fromLegacy` (`SHOULDERS` → all three delts, `BACK` → lats + middle back).
- One mapping file (`muscles.ts`) exists in the backend, the PWA and the app: detailed muscle → Polish label, → body part, → legacy group, and legacy → detailed. `shared/parity/muscles.json` pins it in all three.
- Muscle load and the body map keep reading the legacy groups.
- Families and equipment of built-in exercises are set by the admin as data; there is no family editor yet.

## Alternative considered

- Put the detailed values straight into `muscleGroups`: no new columns, but old builds would show raw codes such as `FRONT_DELTS` and drop them from the muscle map.
- Store the body part next to the muscle: two fields to keep in step, and the owner wants it computed.

## Consequences

- The migration touches every exercise row, so each client pulls all exercises again.
- An old build that edits an exercise's muscles coarsens its detailed muscles to `fromLegacy` of what it sent.
- **Guardrail:** `shared/parity/muscles.json` run by `backend/src/modules/exercise/muscles.test.ts`, the PWA and the app parity tests; the sync push tests for legacy-only and detailed writes.

---

<!-- PL -->

# ADR-029 – Ćwiczenie ma sprzęt, rodzinę i szczegółowe mięśnie; partia jest wyliczana

## Kontekst

Rozszerza [ADR 017](017-primary-muscle-groups.md). Właściciel zdecydował 2026-12-16 (#304): każde ćwiczenie podaje sprzęt (wolny ciężar, maszyna na stos, maszyna na talerze, wyciąg, masa ciała); ten sam ruch na innym sprzęcie to osobne ćwiczenie powiązane w jedną rodzinę („inne wersje”); mięśnie są dokładniejsze (przód, bok i tył barków; górna, środkowa i dolna klatka; plecy bez ogólnego „Plecy”; pośladek średni), a początkujący dalej widzi proste partie (Barki, Plecy, Nogi…). Partia jest zawsze wyliczana z mięśnia, nigdy wpisywana. Zainstalowanych wersji apki nie da się wymusić do aktualizacji i czytają one `muscleGroups` / `primaryMuscleGroups` tylko z 20 starymi wartościami.

## Decyzja

- `MuscleGroup` dostaje `UPPER_CHEST`, `LOWER_CHEST`, `FRONT_DELTS`, `SIDE_DELTS`, `REAR_DELTS`, `GLUTE_MEDIUS`. Lista szczegółowa ma 24 wartości; `BACK` i `SHOULDERS` są tylko dla starych wersji.
- `Exercise` dostaje `muscles` i `primaryMuscles` (szczegółowe, `MuscleGroup[]`, ta sama zasada podzbioru co w ADR 017), `equipment` (`Equipment?`: `FREE_WEIGHT`, `MACHINE`, `PLATE_LOADED`, `CABLE`, `BODYWEIGHT`) i `familyId` (`String?`; ćwiczenia z tą samą wartością to wersje jednego ruchu).
- `muscleGroups` / `primaryMuscleGroups` zostają i serwer zawsze wylicza je ze szczegółowych (`toLegacy`: górna/dolna klatka → `CHEST`, aktony barków → `SHOULDERS`, pośladek średni → `GLUTES`, reszta bez zmian). Zapis tylko ze starymi polami (stara wersja) ustawia szczegółowe przez `fromLegacy` (`SHOULDERS` → trzy aktony, `BACK` → najszerszy + środek pleców).
- Jeden plik mapowania (`muscles.ts`) jest w backendzie, PWA i apce: mięsień szczegółowy → polska nazwa, → partia, → stara grupa, oraz stara grupa → szczegółowe. `shared/parity/muscles.json` pilnuje go we wszystkich trzech.
- Obciążenie mięśni i mapa ciała dalej czytają stare grupy.
- Rodziny i sprzęt ćwiczeń wbudowanych ustawia admin jako dane; edytora rodzin jeszcze nie ma.

## Rozważana alternatywa

- Wpisać szczegółowe wartości wprost do `muscleGroups`: bez nowych kolumn, ale stare wersje pokazałyby surowe kody typu `FRONT_DELTS` i pominęły je na mapie mięśni.
- Zapisywać partię obok mięśnia: dwa pola do pilnowania, a właściciel chce, żeby była wyliczana.

## Konsekwencje

- Migracja zmienia każdy wiersz ćwiczenia, więc każdy klient pobiera wszystkie ćwiczenia ponownie.
- Stara wersja, która edytuje mięśnie ćwiczenia, zgrubia jego szczegółowe mięśnie do `fromLegacy` tego, co wysłała.
- **Zabezpieczenie:** `shared/parity/muscles.json` uruchamiany przez `backend/src/modules/exercise/muscles.test.ts`, testy parytetu PWA i apki; testy sync push dla zapisu tylko starych i szczegółowych pól.
