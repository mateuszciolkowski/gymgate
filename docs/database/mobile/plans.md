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
- `program_id` — plan with days (ADR 065): rows sharing it are the days of one plan; NULL on a one-day plan. From pull or written by the plan form; migration 0014 clears the cursor so a full snapshot fills it.
- `program_name` — the name of the plan the day belongs to; NULL on a one-day plan.
- `day_name` — the day's own name ("Trening A"); NULL on a one-day plan.
- `day_order` — 0-based order of the day in its plan; NULL on a one-day plan.
- `day_optional` — an extra day (ADR 070): outside the rotation, never recommended on Start; default false.
- `outside_goal` — not used since ADR 130 (every workout counts towards the week); it came with ADR 125 and stays so that nothing is dropped; default false.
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
- `program_id` — plan z dniami (ADR 065): wiersze z tym samym identyfikatorem to dni jednego planu; NULL w planie jednodniowym. Z pull albo z formularza planu; migracja 0014 czyści kursor, żeby pełny snapshot je wypełnił.
- `program_name` — nazwa planu, do którego należy dzień; NULL w planie jednodniowym.
- `day_name` — własna nazwa dnia („Trening A”); NULL w planie jednodniowym.
- `day_order` — kolejność dnia w planie, od 0; NULL w planie jednodniowym.
- `day_optional` — dzień dodatkowy (ADR 070): poza kolejką, nigdy nie jest zalecany na Starcie; domyślnie false.
- `outside_goal` — nieużywane od ADR 130 (każdy trening liczy się do tygodnia); przyszło z ADR 125 i zostaje, żeby niczego nie usuwać; domyślnie false.
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Oznaczenie ulubionego jest tutaj kolumną, a na serwerze osobną tabelą.
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
