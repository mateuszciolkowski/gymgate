# refresh_tokens

Purpose: One row is one refresh token of a native app session. Created at mobile login and at every token rotation.

## Columns

- `id` — primary key (UUID).
- `userId` — owner of the session (`users.id`).
- `familyId` — groups all tokens that come from one login.
- `tokenHash` — SHA-256 hash of the token; the token itself is never stored.
- `deviceId` — the device the session belongs to.
- `deviceName` — optional label of the device.
- `createdAt` — when the token was issued.
- `lastUsedAt` — when the token was exchanged; NULL means it has not been used yet.
- `expiresAt` — end of validity, 180 days after issue.
- `revokedAt` — when the token was revoked; NULL means it is active.
- `replacedById` — the token issued in its place at rotation.

## Invariants

- `tokenHash` is unique (unique index).
- Using a token older than the previous one of its family revokes the whole family: application code.
- Deleted together with the user (`onDelete: Cascade`).
- Indexes: `userId`; `familyId`.

---

<!-- PL -->

# refresh_tokens

Cel: Jeden wiersz to jeden token odświeżania sesji aplikacji natywnej. Powstaje przy logowaniu z aplikacji i przy każdej rotacji tokenu.

## Kolumny

- `id` — klucz główny (UUID).
- `userId` — właściciel sesji (`users.id`).
- `familyId` — grupuje wszystkie tokeny pochodzące z jednego logowania.
- `tokenHash` — skrót SHA-256 tokenu; sam token nigdy nie jest zapisywany.
- `deviceId` — urządzenie, do którego należy sesja.
- `deviceName` — opcjonalna etykieta urządzenia.
- `createdAt` — kiedy token został wydany.
- `lastUsedAt` — kiedy token został wymieniony; NULL oznacza, że jeszcze go nie użyto.
- `expiresAt` — koniec ważności, 180 dni od wydania.
- `revokedAt` — kiedy token został unieważniony; NULL oznacza, że jest aktywny.
- `replacedById` — token wydany w jego miejsce przy rotacji.

## Niezmienniki

- `tokenHash` jest unikalny (indeks unikalny).
- Użycie tokenu starszego niż poprzedni z jego rodziny unieważnia całą rodzinę: kod aplikacji.
- Usuwane razem z użytkownikiem (`onDelete: Cascade`).
- Indeksy: `userId`; `familyId`.
