# exercises

Purpose: One row is one exercise the user can see: global or their own; the local copy of the server tables `exercises` and `exercise_photos`. Written by the repositories and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `name` — display name.
- `muscle_groups` — JSON array of muscle group names.
- `primary_muscle_groups` — JSON array, the primary groups among `muscle_groups` (ADR 017); `[]` until the server sends it, then read through `primaryMuscles()`.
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
- `description` — opcjonalny dowolny opis.
- `creator_user_id` — właściciel; NULL dla ćwiczenia globalnego.
- `photos` — tablica JSON `[{ id, photoStage, photoUrl }]`; domyślnie `[]`.
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Zdjęcia są osadzone w `photos`; nie ma lokalnej tabeli zdjęć.
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
