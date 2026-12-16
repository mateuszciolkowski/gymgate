# Database docs: native app

The native app is offline-first: screens read and write a local SQLite database (expo-sqlite with Drizzle), and the sync engine exchanges changes with the server. The schema is `mobile/src/db/schema.ts`. Column names are the SQLite column names. Server tables: [../README.md](../README.md).

- Timestamps are ISO-8601 UTC text with milliseconds, exactly as the server sends them, so text order is time order.
- There are no foreign keys on purpose: cascades are done by the repositories, and pull may apply rows in any order.
- A change to `mobile/src/db/schema.ts` updates `docs/database/mobile` in the same commit (doc guard), and the sync test `mobile/src/db/databaseDocs.test.ts` checks tables and columns.

## Tables

| table | what one row is |
|---|---|
| [`workouts`](workouts.md) | workouts of the signed-in user |
| [`workout_items`](workout_items.md) | exercises performed in a workout |
| [`workout_sets`](workout_sets.md) | sets of an exercise in a workout |
| [`exercises`](exercises.md) | exercises with their photos embedded |
| [`plans`](plans.md) | workout plans with the favourite mark |
| [`plan_items`](plan_items.md) | exercises of a plan, in order, with their alternatives |
| [`pending_notes`](pending_notes.md) | notes waiting for the next workout |
| [`gym_machines`](gym_machines.md) | the user's named machines inside a gym |
| [`gyms`](gyms.md) | gyms the user can pick |
| [`profile`](profile.md) | the signed-in user |
| [`outbox`](outbox.md) | local changes waiting to be pushed |
| [`sync_state`](sync_state.md) | cursor and clock of the sync engine |
| [`sync_issues`](sync_issues.md) | operations the server rejected |
| [`feedback_queue`](feedback_queue.md) | feedback reports waiting for a connection |

---

<!-- PL -->

# Dokumentacja bazy danych: aplikacja natywna

Aplikacja natywna działa offline-first: ekrany czytają i zapisują lokalną bazę SQLite (expo-sqlite z Drizzle), a silnik synchronizacji wymienia zmiany z serwerem. Schemat to `mobile/src/db/schema.ts`. Nazwy kolumn to nazwy kolumn SQLite. Tabele serwera: [../README.md](../README.md).

- Znaczniki czasu to tekst ISO-8601 UTC z milisekundami, dokładnie taki, jaki wysyła serwer, więc kolejność tekstowa jest kolejnością czasową.
- Kluczy obcych nie ma celowo: kaskady wykonują repozytoria, a pull może nakładać wiersze w dowolnej kolejności.
- Zmiana w `mobile/src/db/schema.ts` aktualizuje `docs/database/mobile` w tym samym commicie (doc guard), a test zgodności `mobile/src/db/databaseDocs.test.ts` sprawdza tabele i kolumny.

## Tabele

| tabela | czym jest jeden wiersz |
|---|---|
| [`workouts`](workouts.md) | treningi zalogowanego użytkownika |
| [`workout_items`](workout_items.md) | ćwiczenia wykonane w treningu |
| [`workout_sets`](workout_sets.md) | serie ćwiczenia w treningu |
| [`exercises`](exercises.md) | ćwiczenia z osadzonymi zdjęciami |
| [`plans`](plans.md) | plany treningowe z oznaczeniem ulubionego |
| [`plan_items`](plan_items.md) | ćwiczenia planu, w kolejności, z alternatywami |
| [`pending_notes`](pending_notes.md) | notatki czekające na następny trening |
| [`gym_machines`](gym_machines.md) | nazwane przez użytkownika maszyny w siłowni |
| [`gyms`](gyms.md) | siłownie, które użytkownik może wybrać |
| [`profile`](profile.md) | zalogowany użytkownik |
| [`outbox`](outbox.md) | lokalne zmiany czekające na wysłanie |
| [`sync_state`](sync_state.md) | kursor i zegar silnika synchronizacji |
| [`sync_issues`](sync_issues.md) | operacje odrzucone przez serwer |
| [`feedback_queue`](feedback_queue.md) | zgłoszenia czekające na połączenie |
