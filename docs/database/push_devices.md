# push_devices

Purpose: unused since ADR 079, which removed phone notifications; nothing reads or writes it. One row was a browser that got notifications about a coach's change (ADR 075). Dropping the table waits for the owner.

## Columns

- `id` — primary key (UUID).
- `userId` — whose device it is (`users.id`).
- `kind` — `WEB`; room for the native app later.
- `address` — the address the browser's push service gave; the server calls it.
- `createdAt` — when notifications were turned on.

## Invariants

- `address` is unique: a browser belongs to the person who turned notifications on there last.
- Only https addresses of known push services are stored; at most the 10 newest per user.
- Deleted when the person turns notifications off or logs out, when the push service says the address is gone (404, 410), and together with the user (`onDelete: Cascade`).
- Not synced: no trigger, REST only (`/api/push`).

---

<!-- PL -->

# push_devices

Cel: nieużywana od ADR 079, który usunął powiadomienia na telefon; nic jej nie czyta ani nie zapisuje. Jeden wiersz to była przeglądarka z powiadomieniami o zmianie trenera (ADR 075). Usunięcie tabeli czeka na właściciela.

## Kolumny

- `id` — klucz główny (UUID).
- `userId` — czyje to urządzenie (`users.id`).
- `kind` — `WEB`; miejsce na aplikację natywną później.
- `address` — adres od usługi powiadomień przeglądarki; serwer go woła.
- `createdAt` — kiedy włączono powiadomienia.

## Niezmienniki

- `address` jest unikalny: przeglądarka należy do osoby, która włączyła w niej powiadomienia ostatnia.
- Zapisywane są tylko adresy https znanych usług powiadomień; najwyżej 10 najnowszych na użytkownika.
- Usuwany, gdy osoba wyłączy powiadomienia albo się wyloguje, gdy usługa odpowie, że adresu już nie ma (404, 410), i razem z użytkownikiem (`onDelete: Cascade`).
- Niesynchronizowana: brak wyzwalacza, tylko REST (`/api/push`).
