# coach_settings_notices

Purpose: One row is one message to a trainee about training settings their coach changed (ADR 174). An admin's change leaves none.

## Columns

- `id` — primary key (UUID).
- `clientUserId` — the trainee who reads it (`users.id`).
- `coachUserId` — the coach who changed them; NULL after that account is deleted.
- `coachName` — the coach's name at that time.
- `changes` — a list of `{ key, exerciseId?, exerciseName?, date?, before, after }` (`SettingChange` in `clientSettings.service.ts`); the exercise only for a setting of one exercise, `date` only for `bodyWeight`; `defaultGym` has `{ id, name }` or null; `before` is null when it was never set.
- `createdAt` — when the last of them was made.
- `seenAt` — when the trainee accepted it; NULL = unread.

## Invariants

- At most one unread row per trainee and coach: a later change replaces it with a new row that joins both. Without a difference left there is no row.
- Written in the same transaction as the change of the settings.
- Deleted with the trainee (`onDelete: Cascade`); the coach's deletion only clears `coachUserId`.
- Not synced: no trigger, read over REST (`GET /api/coach/me`).
- Index: `clientUserId, createdAt`.

---

<!-- PL -->

# coach_settings_notices

Cel: Jeden wiersz to jedna wiadomość dla podopiecznego o ustawieniach treningu, które zmienił trener (ADR 174). Zmiana admina nie zostawia żadnej.

## Kolumny

- `id` — klucz główny (UUID).
- `clientUserId` — podopieczny, który ją czyta (`users.id`).
- `coachUserId` — trener, który je zmienił; NULL po usunięciu tego konta.
- `coachName` — imię i nazwisko trenera z tamtej chwili.
- `changes` — lista `{ key, exerciseId?, exerciseName?, date?, before, after }` (`SettingChange` w `clientSettings.service.ts`); dane ćwiczenia tylko przy ustawieniu jednego ćwiczenia, `date` tylko przy `bodyWeight`; `defaultGym` ma `{ id, name }` albo null; `before` to null, gdy nigdy go nie ustawiono.
- `createdAt` — kiedy zrobiono ostatnią z nich.
- `seenAt` — kiedy podopieczny ją zaakceptował; NULL = nieprzeczytana.

## Niezmienniki

- Najwyżej jeden nieprzeczytany wiersz na podopiecznego i trenera: późniejsza zmiana zastępuje go nowym, który łączy obie. Gdy nie zostaje żadna różnica, wiersza nie ma.
- Zapisywana w tej samej transakcji co zmiana ustawień.
- Usuwana z podopiecznym (`onDelete: Cascade`); usunięcie konta trenera tylko czyści `coachUserId`.
- Niesynchronizowana: brak wyzwalacza, odczyt przez REST (`GET /api/coach/me`).
- Indeks: `clientUserId, createdAt`.
