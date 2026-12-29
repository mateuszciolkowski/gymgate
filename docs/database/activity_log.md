# activity_log

Purpose: One row is one thing a person did in the PWA or the app, for the admin's journal (#637, ADR 140).

## Columns

- `id` — UUID.
- `userId` — who did it → `users.id`, CASCADE: the journal goes away with the account.
- `action` — what, as area and verb, e.g. `app.open`, `workout.create`, `set.add`; the list is `activity.actions.ts` in the backend. `app.open` is one visit: a request after a break of 30 minutes.
- `client` — `PWA` or `APP`, from the `User-Agent` header.
- `details` — `{ name }` of the workout, exercise, plan or gym it was about, and for a set its result. NULL when there is nothing to name. Never notes, body weight, phone, passwords or e-mail addresses.
- `at` — when; for a change made offline in the app, when it was made.

## Invariants

- Written in the background after a successful answer: a failure here never fails or delays the person's request.
- An operation of the app sent twice is written once.
- What an admin does in the panel is not here; it is in [`admin_log`](admin_log.md).
- The API drops rows older than 90 days; the privacy policy promises it.
- Not synced: no trigger and no local table in the app. It is a part of the person's data export.
- Indexes: `at`; `userId` + `at`.

---

<!-- PL -->

# activity_log

Cel: Jeden wiersz to jedna rzecz, którą ktoś zrobił w PWA lub aplikacji, dla dziennika admina (#637, ADR 140).

## Kolumny

- `id` — UUID.
- `userId` — kto to zrobił → `users.id`, CASCADE: dziennik znika razem z kontem.
- `action` — co, jako obszar i czynność, np. `app.open`, `workout.create`, `set.add`; lista jest w `activity.actions.ts` w backendzie. `app.open` to jedna wizyta: żądanie po przerwie 30 minut.
- `client` — `PWA` albo `APP`, z nagłówka `User-Agent`.
- `details` — `{ name }` treningu, ćwiczenia, planu lub siłowni, a przy serii także jej wynik. NULL, gdy nie ma czego nazwać. Nigdy notatki, masa ciała, telefon, hasła ani adresy e-mail.
- `at` — kiedy; przy zmianie zrobionej w aplikacji bez internetu: kiedy ją zrobiono.

## Niezmienniki

- Zapis idzie w tle po udanej odpowiedzi: błąd tutaj nigdy nie psuje ani nie opóźnia żądania tej osoby.
- Operacja aplikacji wysłana dwa razy zapisuje się raz.
- Tego, co admin robi w panelu, tu nie ma; jest w [`admin_log`](admin_log.md).
- API kasuje wiersze starsze niż 90 dni; obiecuje to polityka prywatności.
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce. Jest częścią eksportu danych tej osoby.
- Indeksy: `at`; `userId` + `at`.
