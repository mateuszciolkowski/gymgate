# feedback_queue

Purpose: One row is a "Zgłoś uwagę" report written while the server could not be reached (no connection, timeout, a new login needed). It is sent with `POST /api/feedback` after the next successful sync and then deleted (#144). Local only: not a synced table, and the server has no copy until the report is sent.

## Columns

- `id` — primary key; a random UUID made on the device.
- `payload` — the `POST /api/feedback` body (`type`, `message`, `context`) as JSON.
- `created_at` — when the report was written; ISO-8601 UTC text. Reports are sent in this order.
- `attempts` — failed send attempts so far.
- `last_error` — message of the last failed attempt, or null.

## Invariants

- A sent report is deleted. A report the server refuses for good (4xx other than 429) is deleted too, because sending it again cannot succeed; offline, 5xx, 429 and a needed login keep it for the next sync.
- The file is per account (`gymgate-{userId}.db`), so a report is sent with the token of the account that wrote it.

---

<!-- PL -->

# feedback_queue

Cel: Jeden wiersz to zgłoszenie „Zgłoś uwagę” napisane, gdy serwer był nieosiągalny (brak połączenia, przekroczony czas, potrzebne ponowne logowanie). Wysyłane jest przez `POST /api/feedback` po następnej udanej synchronizacji, a potem usuwane (#144). Tylko lokalnie: to nie jest tabela synchronizowana, a serwer nie ma kopii, dopóki zgłoszenie nie zostanie wysłane.

## Kolumny

- `id` — klucz główny; losowy UUID nadany na urządzeniu.
- `payload` — treść żądania `POST /api/feedback` (`type`, `message`, `context`) jako JSON.
- `created_at` — kiedy zgłoszenie zostało napisane; tekst ISO-8601 UTC. Zgłoszenia są wysyłane w tej kolejności.
- `attempts` — liczba dotychczasowych nieudanych prób wysłania.
- `last_error` — komunikat ostatniej nieudanej próby albo null.

## Niezmienniki

- Wysłane zgłoszenie jest usuwane. Zgłoszenie odrzucone przez serwer na stałe (4xx inne niż 429) też jest usuwane, bo ponowne wysłanie nie może się udać; brak sieci, 5xx, 429 i potrzebne logowanie zostawiają je do następnej synchronizacji.
- Plik jest osobny dla każdego konta (`gymgate-{userId}.db`), więc zgłoszenie idzie z tokenem konta, które je napisało.
