---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/utils/muscles.ts, mobile/src/domain/muscles.ts, backend/src/modules/exercise/muscles.ts, shared/parity/muscles.json, backend/prisma/schema.prisma, mobile/src/db/schema.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-030 – The Exercise Stores Its Kind; Defaults 6–8 and 8–12; Alternatives Are Similar Exercises

## Context

Partly supersedes [ADR 028](028-rep-range-per-exercise.md), rules 1 and 2. Owner feedback on #304, 2026-12-16: the defaults should be 6–8 for multi-joint and 8–12 for single-joint exercises. Counting main muscle groups misjudges isolations with helpers from another part (face pulls, rear-delt flyes, kickbacks, nordic curls were "multi-joint"). The exercise screen should split "Inne wersje" (the same movement on other equipment, ADR 029) from "Alternatywy" (other exercises for similar muscles).

## Decision

1. Default range: 6–8 for a multi-joint exercise, 8–12 for a single-joint one; the user's own range still wins.
2. `Exercise.compound` (boolean, nullable, synced) stores the kind. The admin sets it for public exercises, the author in the form. Null = the ADR 028 rule on muscle groups.
3. `similarExercises(ex, all)`: exercises sharing at least one main muscle, not the exercise itself nor its family; score = 3 × shared main muscles + shared muscles − difference in main-muscle count; ties by name; at most 6. It is the same function in the backend and both clients.
4. The exercise screen lists the main and secondary muscles directly (no "Szczegóły" toggle), then "Inne wersje", then "Alternatywy".

## Alternative considered

- A better heuristic from the detailed muscles: bench press (main: chest) and a fly (main: chest) look the same, so muscles cannot tell the kind; a stored field can.
- A movement-pattern taxonomy for alternatives: more data to maintain for little gain over shared main muscles.

## Consequences

- One more additive column in the ADR 029 migrations (server and app migration 0007); old builds ignore it.
- Users with a stored own range keep it; others see the new defaults at once.
- **Guardrail:** `shared/parity/progression.json` `repRange` cases with `compound`, `shared/parity/muscles.json` `similarExercises`, run by the backend and both clients.

<!-- PL -->

# ADR-030 – Ćwiczenie zapisuje swój rodzaj; domyślnie 6–8 i 8–12; alternatywy to podobne ćwiczenia

## Kontekst

Częściowo zastępuje [ADR 028](028-rep-range-per-exercise.md), punkty 1 i 2. Uwaga właściciela do #304 z 2026-12-16: domyślnie 6–8 dla ćwiczeń wielostawowych i 8–12 dla izolowanych. Liczenie głównych partii źle ocenia izolacje z pomocniczymi mięśniami z innej partii (face pulls, odwrotne rozpiętki, kickback, nordic curls wychodziły „złożone”). Ekran ćwiczenia ma oddzielić „Inne wersje” (ten sam ruch na innym sprzęcie, ADR 029) od „Alternatyw” (inne ćwiczenia na podobne mięśnie).

## Decyzja

1. Zakres domyślny: 6–8 dla ćwiczenia wielostawowego, 8–12 dla izolowanego; własny zakres użytkownika nadal wygrywa.
2. `Exercise.compound` (boolean, może być null, synchronizowane) zapisuje rodzaj. Dla ćwiczeń publicznych ustawia go admin, dla własnych autor w formularzu. Null = reguła z ADR 028 na partiach.
3. `similarExercises(ex, all)`: ćwiczenia, które mają co najmniej jeden wspólny mięsień główny, bez samego ćwiczenia i jego rodziny; wynik = 3 × wspólne mięśnie główne + wspólne mięśnie − różnica w liczbie głównych; remis po nazwie; najwyżej 6. Ta sama funkcja w backendzie i obu klientach.
4. Ekran ćwiczenia od razu wypisuje mięśnie główne i pomocnicze (bez przycisku „Szczegóły”), potem „Inne wersje”, potem „Alternatywy”.

## Rozważona alternatywa

- Lepsza heurystyka ze szczegółowych mięśni: wyciskanie (główna: klatka) i rozpiętki (główna: klatka) wyglądają tak samo, więc mięśnie nie rozstrzygną rodzaju; zapisane pole tak.
- Taksonomia wzorców ruchu dla alternatyw: więcej danych do utrzymania przy małym zysku względem wspólnych mięśni głównych.

## Konsekwencje

- Jedna kolumna więcej, addytywnie, w migracjach ADR 029 (serwer i migracja aplikacji 0007); stare wersje ją pomijają.
- Użytkownicy z zapisanym własnym zakresem go zachowują; pozostali od razu widzą nowe domyślne.
- **Zabezpieczenie:** przypadki `repRange` z `compound` w `shared/parity/progression.json` i `similarExercises` w `shared/parity/muscles.json`, uruchamiane przez backend i oba klienty.
