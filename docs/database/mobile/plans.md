# plans

Purpose: One row is one workout plan the user can see; the local copy of the server tables `workout_plans` and `user_favorite_plans`. Written by the repositories and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `name` — plan name.
- `short_name` — optional short label.
- `creator_user_id` — owner; NULL for a built-in plan.
- `is_public` — true when other users can see the plan.
- `is_favorite` — true when the signed-in user marked the plan as a favourite; default false.
- `current_version` — the version the plan is on (ADR 046), from 1; raised only by "Utwórz nową wersję" (`plan.newVersion`), or taken from the server; default 1.
- `audience` — who a built-in plan is for (`MALE`, `FEMALE`, `UNISEX`, ADR 058); NULL on own plans and read as `UNISEX`; comes only from pull (migration 0013 clears the cursor so a full snapshot fills it).
- `created_at` — when the row was created; ISO-8601 UTC text.
- `updated_at` — when the row was last changed; ISO-8601 UTC text.

## Invariants

- The favourite mark is a column here and a separate table on the server.
- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.

---

<!-- PL -->

# plans

Cel: Jeden wiersz to jeden plan treningowy widoczny dla użytkownika; lokalna kopia serwerowych tabel `workout_plans` i `user_favorite_plans`. Zapisują go repozytoria oraz pull.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `name` — nazwa planu.
- `short_name` — opcjonalna krótka etykieta.
- `creator_user_id` — właściciel; NULL dla planu wbudowanego.
- `is_public` — true, gdy inni użytkownicy widzą plan.
- `is_favorite` — true, gdy zalogowany użytkownik oznaczył plan jako ulubiony; domyślnie false.
- `current_version` — wersja, na której plan jest (ADR 046), od 1; podnosi ją tylko „Utwórz nową wersję” (`plan.newVersion`) albo przychodzi z serwera; domyślnie 1.
- `audience` — dla kogo jest plan wbudowany (`MALE`, `FEMALE`, `UNISEX`, ADR 058); NULL przy planach własnych i czytane jako `UNISEX`; przychodzi tylko z pull (migracja 0013 czyści kursor, więc pełny snapshot je uzupełnia).
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Oznaczenie ulubionego jest tutaj kolumną, a na serwerze osobną tabelą.
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
