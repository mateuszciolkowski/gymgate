# exercises

Purpose: One row is one exercise the user can see: global or their own; the local copy of the server tables `exercises` and `exercise_photos`. Written by the repositories and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `name` — display name.
- `muscle_groups` — JSON array of muscle group names.
- `primary_muscle_groups` — JSON array, the primary groups among `muscle_groups` (ADR 017); `[]` until the server sends it, then read through `primaryMuscles()`.
- `muscles` — JSON array, the detailed muscles (ADR 029); default `[]` until the server sends them, `exerciseMuscles()` then derives them from `muscle_groups`. Cleared locally when the legacy groups change.
- `primary_muscles` — JSON array, the primary detailed muscles; default `[]`, read through `exercisePrimaryMuscles()`.
- `equipment` — `FREE_WEIGHT`, `MACHINE`, `PLATE_LOADED`, `CABLE`, `BODYWEIGHT` or NULL.
- `family_id` — exercises with the same value are versions of one movement on other equipment; NULL when none.
- `compound` — integer boolean or NULL: multi-joint or single-joint (ADR 030); NULL = derived from the muscles.
- `timed` — integer boolean: measured in time by default (ADR 128); the person's own choice is in `profile.timed_exercises`; default false.
- `description` — optional free text.
- `creator_user_id` — owner; NULL for a global exercise.
- `photos` — JSON array `[{ id, photoStage, photoUrl }]`; default `[]`.
- `created_at` — when the row was created; ISO-8601 UTC text.
- `updated_at` — when the row was last changed; ISO-8601 UTC text.

## Invariants

- Photos are embedded in `photos`; there is no local photo table.
- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.

---

<!-- PL -->

# exercises

Cel: Jeden wiersz to jedno ćwiczenie widoczne dla użytkownika: globalne albo własne; lokalna kopia serwerowych tabel `exercises` i `exercise_photos`. Zapisują go repozytoria oraz pull.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `name` — nazwa wyświetlana.
- `muscle_groups` — tablica JSON z nazwami grup mięśni.
- `primary_muscle_groups` — tablica JSON, partie wiodące spośród `muscle_groups` (ADR 017); `[]`, dopóki serwer jej nie przyśle, czytana przez `primaryMuscles()`.
- `muscles` — tablica JSON, szczegółowe mięśnie (ADR 029); domyślnie `[]`, dopóki serwer ich nie przyśle, wtedy `exerciseMuscles()` wylicza je z `muscle_groups`. Czyszczona lokalnie, gdy zmieniają się stare partie.
- `primary_muscles` — tablica JSON, wiodące mięśnie szczegółowe; domyślnie `[]`, czytane przez `exercisePrimaryMuscles()`.
- `equipment` — `FREE_WEIGHT`, `MACHINE`, `PLATE_LOADED`, `CABLE`, `BODYWEIGHT` albo NULL.
- `family_id` — ćwiczenia z tą samą wartością to wersje jednego ruchu na innym sprzęcie; NULL, gdy brak.
- `compound` — integer jako boolean albo NULL: wielostawowe albo izolowane (ADR 030); NULL = wyliczane z mięśni.
- `timed` — integer jako boolean: domyślnie mierzone w czasie (ADR 128); własny wybór osoby jest w `profile.timed_exercises`; domyślnie false.
- `description` — opcjonalny dowolny opis.
- `creator_user_id` — właściciel; NULL dla ćwiczenia globalnego.
- `photos` — tablica JSON `[{ id, photoStage, photoUrl }]`; domyślnie `[]`.
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Zdjęcia są osadzone w `photos`; nie ma lokalnej tabeli zdjęć.
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
