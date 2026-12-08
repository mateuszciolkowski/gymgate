# auth_tokens

Purpose: One row is a one-time token sent by e-mail: a password reset or an e-mail change confirmation. Created by the account endpoints of the `auth` module.

## Columns

- `id` — primary key (UUID).
- `userId` — the account the token belongs to (`users.id`).
- `type` — `PASSWORD_RESET` or `EMAIL_CHANGE`.
- `tokenHash` — SHA-256 hash of the token; the token itself is never stored.
- `newEmail` — the address to switch to; set only for `EMAIL_CHANGE`.
- `expiresAt` — end of validity.
- `usedAt` — when the token was used; NULL means unused.
- `createdAt` — when the token was issued.

## Invariants

- `tokenHash` is unique (unique index).
- `type` is a plain string: the allowed values are enforced only in application code.
- Deleted together with the user (`onDelete: Cascade`).
- Index on `userId` with `type`.
- Not synced to clients: no trigger, and not part of `GET /api/sync/pull`.

---

<!-- PL -->

# auth_tokens

Cel: Jeden wiersz to jednorazowy token wysyłany e-mailem: reset hasła albo potwierdzenie zmiany adresu e-mail. Tworzą go endpointy konta w module `auth`.

## Kolumny

- `id` — klucz główny (UUID).
- `userId` — konto, do którego należy token (`users.id`).
- `type` — `PASSWORD_RESET` albo `EMAIL_CHANGE`.
- `tokenHash` — skrót SHA-256 tokenu; sam token nigdy nie jest zapisywany.
- `newEmail` — adres, na który konto ma przejść; ustawiany tylko dla `EMAIL_CHANGE`.
- `expiresAt` — koniec ważności.
- `usedAt` — kiedy token został użyty; NULL oznacza nieużyty.
- `createdAt` — kiedy token został wydany.

## Niezmienniki

- `tokenHash` jest unikalny (indeks unikalny).
- `type` to zwykły tekst: dozwolone wartości wymusza tylko kod aplikacji.
- Usuwane razem z użytkownikiem (`onDelete: Cascade`).
- Indeks na `userId` razem z `type`.
- Nie jest synchronizowana z klientami: brak wyzwalacza i nie wchodzi w `GET /api/sync/pull`.
