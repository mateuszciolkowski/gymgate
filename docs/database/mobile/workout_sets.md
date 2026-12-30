# workout_sets

Purpose: One row is one set of an exercise in a workout; the local copy of the server table `workout_sets`. Written by the repositories and by pull.

## Columns

- `id` — primary key; the same id as on the server.
- `item_id` — the workout item (`workout_items.id`).
- `set_number` — number of the set within the item.
- `weight` — weight in kilograms as decimal text, exactly as the server sends it (`"62.5"`, `"60"`).
- `repetitions` — number of repetitions; 0 in a timed set.
- `duration_seconds` — seconds of a timed set (ADR 128); NULL = a set of repetitions.
- `warm_up` — a warm-up set (ADR 154), 0 by default; left out of records, kilograms, set counts and hints.
- `reps_in_reserve` — repetitions left in reserve after the set (ADR 157), 0 to 4, 4 = four or more; NULL = not said. With the option on a set starts at 2 (ADR 158). Read only by the weight hints.
- `created_at` — when the row was created; ISO-8601 UTC text.
- `updated_at` — when the row was last changed; ISO-8601 UTC text.

## Invariants

- Arithmetic on `weight` is done in hundredths, never on floats (`mobile/src/domain/weight.ts`): application code.
- No foreign keys: related rows are removed by the repositories, and pull may apply rows in any order.
- Index on `item_id`.

---

<!-- PL -->

# workout_sets

Cel: Jeden wiersz to jedna seria ćwiczenia w treningu; lokalna kopia serwerowej tabeli `workout_sets`. Zapisują go repozytoria oraz pull.

## Kolumny

- `id` — klucz główny; to samo id co na serwerze.
- `item_id` — pozycja treningu (`workout_items.id`).
- `set_number` — numer serii w obrębie pozycji.
- `weight` — ciężar w kilogramach jako tekst dziesiętny, dokładnie tak, jak wysyła go serwer (`"62.5"`, `"60"`).
- `repetitions` — liczba powtórzeń; 0 w serii na czas.
- `duration_seconds` — sekundy serii na czas (ADR 128); NULL = seria powtórzeń.
- `warm_up` — seria rozgrzewkowa (ADR 154), domyślnie 0; pomijana w rekordach, kilogramach, liczbie serii i podpowiedziach.
- `reps_in_reserve` — powtórzenia w zapasie po serii (ADR 157), od 0 do 4, 4 = cztery lub więcej; NULL = brak odpowiedzi. Przy włączonej opcji seria zaczyna od 2 (ADR 158). Używają ich tylko podpowiedzi ciężaru.
- `created_at` — kiedy wiersz został utworzony; tekst ISO-8601 UTC.
- `updated_at` — kiedy wiersz został ostatnio zmieniony; tekst ISO-8601 UTC.

## Niezmienniki

- Arytmetyka na `weight` odbywa się w setnych, nigdy na liczbach zmiennoprzecinkowych (`mobile/src/domain/weight.ts`): kod aplikacji.
- Brak kluczy obcych: powiązane wiersze usuwają repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
- Indeks na `item_id`.
