---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/utils/muscles.ts, mobile/src/domain/muscles.ts, backend/src/modules/exercise/muscles.ts, shared/parity/muscles.json, backend/prisma/schema.prisma, mobile/src/db/schema.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-030 – Default Rep Range by Equipment, Then by the Stored Kind; Alternatives Are Similar Exercises

## Context

Partly supersedes [ADR 028](028-rep-range-per-exercise.md), rules 1 and 2. Owner feedback on #304, 2026-12-16: defaults follow the equipment — free weight and plate-loaded machines 6–8, stack machines and cables 8–12; bodyweight exercises 6–8 when multi-joint, else 8–12. Counting main muscle groups misjudges isolations with helpers from another part (face pulls, rear-delt flyes, kickbacks, nordic curls were "multi-joint"). The exercise screen should split "Inne wersje" (the same movement on other equipment, ADR 029) from "Alternatywy" (other exercises for similar muscles).

## Decision

1. Default range by equipment: `FREE_WEIGHT` and `PLATE_LOADED` 6–8, `MACHINE` and `CABLE` 8–12; `BODYWEIGHT` or no equipment: 6–8 when multi-joint, else 8–12. The user's own range (per exercise, on the device) still wins and is marked "Własny zakres".
2. `Exercise.compound` (boolean, nullable, synced) stores the kind, shown on the exercise and used where equipment does not decide. The admin sets it for public exercises, the author in the form. Null = the ADR 028 rule on muscle groups.
3. `similarExercises(ex, all)`: exercises sharing at least one main muscle, not the exercise itself nor its family; score = 3 × shared main muscles + shared muscles − difference in main-muscle count; ties by name; at most 6. It is the same function in the backend and both clients.
4. The exercise screen lists the main and secondary muscles directly (no "Szczegóły" toggle), then "Inne wersje", then "Alternatywy".

## Alternative considered

- Range by kind only (first proposal): a dumbbell lateral raise and a machine chest press would get the opposite of what the owner trains.
- A better heuristic from the detailed muscles: bench press (main: chest) and a fly (main: chest) look the same, so muscles cannot tell the kind; a stored field can.
- A movement-pattern taxonomy for alternatives: more data to maintain for little gain over shared main muscles.

## Consequences

- One more additive column in the ADR 029 migrations (server and app migration 0007); old builds ignore it.
- Users with a stored own range keep it; others see the new defaults at once.
- **Guardrail:** `shared/parity/progression.json` `repRange` cases with `equipment` and `compound`, `shared/parity/muscles.json` `similarExercises`, run by the backend and both clients.

<!-- PL -->

# ADR-030 – Domyślny zakres według sprzętu, potem według zapisanego rodzaju; alternatywy to podobne ćwiczenia

## Kontekst

Częściowo zastępuje [ADR 028](028-rep-range-per-exercise.md), punkty 1 i 2. Uwaga właściciela do #304 z 2026-12-16: zakres domyślny wynika ze sprzętu — wolny ciężar i maszyny na talerze 6–8, maszyny na stosie i wyciąg 8–12; ćwiczenia z masą ciała 6–8, gdy wielostawowe, inaczej 8–12. Liczenie głównych partii źle ocenia izolacje z pomocniczymi mięśniami z innej partii (face pulls, odwrotne rozpiętki, kickback, nordic curls wychodziły „złożone”). Ekran ćwiczenia ma oddzielić „Inne wersje” (ten sam ruch na innym sprzęcie, ADR 029) od „Alternatyw” (inne ćwiczenia na podobne mięśnie).

## Decyzja

1. Zakres domyślny według sprzętu: `FREE_WEIGHT` i `PLATE_LOADED` 6–8, `MACHINE` i `CABLE` 8–12; `BODYWEIGHT` albo brak sprzętu: 6–8 dla wielostawowego, inaczej 8–12. Własny zakres użytkownika (dla ćwiczenia, na urządzeniu) nadal wygrywa i jest oznaczony „Własny zakres”.
2. `Exercise.compound` (boolean, może być null, synchronizowane) zapisuje rodzaj, widoczny przy ćwiczeniu i używany tam, gdzie sprzęt nie rozstrzyga. Dla ćwiczeń publicznych ustawia go admin, dla własnych autor w formularzu. Null = reguła z ADR 028 na partiach.
3. `similarExercises(ex, all)`: ćwiczenia, które mają co najmniej jeden wspólny mięsień główny, bez samego ćwiczenia i jego rodziny; wynik = 3 × wspólne mięśnie główne + wspólne mięśnie − różnica w liczbie głównych; remis po nazwie; najwyżej 6. Ta sama funkcja w backendzie i obu klientach.
4. Ekran ćwiczenia od razu wypisuje mięśnie główne i pomocnicze (bez przycisku „Szczegóły”), potem „Inne wersje”, potem „Alternatywy”.

## Rozważona alternatywa

- Zakres tylko według rodzaju (pierwsza propozycja): unoszenie hantli bokiem i wyciskanie na maszynie dostałyby odwrotnie, niż trenuje właściciel.
- Lepsza heurystyka ze szczegółowych mięśni: wyciskanie (główna: klatka) i rozpiętki (główna: klatka) wyglądają tak samo, więc mięśnie nie rozstrzygną rodzaju; zapisane pole tak.
- Taksonomia wzorców ruchu dla alternatyw: więcej danych do utrzymania przy małym zysku względem wspólnych mięśni głównych.

## Konsekwencje

- Jedna kolumna więcej, addytywnie, w migracjach ADR 029 (serwer i migracja aplikacji 0007); stare wersje ją pomijają.
- Użytkownicy z zapisanym własnym zakresem go zachowują; pozostali od razu widzą nowe domyślne.
- **Zabezpieczenie:** przypadki `repRange` z `equipment` i `compound` w `shared/parity/progression.json` i `similarExercises` w `shared/parity/muscles.json`, uruchamiane przez backend i oba klienty.
