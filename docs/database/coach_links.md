# coach_links

Purpose: One row is a coach and a trainee, or a coach's invitation nobody accepted yet (ADR 074).

## Columns

- `id` — primary key (UUID).
- `coachUserId` — the coach (`users.id`).
- `clientUserId` — the trainee (`users.id`); NULL while the invitation waits.
- `status` — `PENDING`, `ACTIVE` or `ENDED`.
- `codeHash` — SHA-256 of the invitation code; the code itself is never stored. NULL once accepted.
- `expiresAt` — end of the invitation's validity (7 days); means nothing after it is accepted.
- `createdAt` — when the invitation was made.
- `acceptedAt` — when the trainee agreed.
- `endedAt` — when either side ended the link.
- `sharesWeightAndGym` — the trainee lets this coach see and change the body weight and the default gym (ADR 175). False by default: for every link made before it and for an accept from an older app.

## Invariants

- At most one `ACTIVE` row per `clientUserId`: the partial unique index `coach_links_one_active_coach`, which lives only in the migration (Prisma cannot express it).
- `codeHash` is unique.
- Only an `ACTIVE` row gives the coach access, checked on every request.
- Deleted together with either user (`onDelete: Cascade`); expired invitations are deleted when the coach makes a new one.
- Not synced: no trigger, read over REST (`/api/coach`).

---

<!-- PL -->

# coach_links

Cel: Jeden wiersz to trener i podopieczny albo zaproszenie trenera, którego nikt jeszcze nie przyjął (ADR 074).

## Kolumny

- `id` — klucz główny (UUID).
- `coachUserId` — trener (`users.id`).
- `clientUserId` — podopieczny (`users.id`); NULL, dopóki zaproszenie czeka.
- `status` — `PENDING`, `ACTIVE` albo `ENDED`.
- `codeHash` — skrót SHA-256 kodu zaproszenia; sam kod nigdy nie jest zapisywany. NULL po przyjęciu.
- `expiresAt` — koniec ważności zaproszenia (7 dni); po przyjęciu bez znaczenia.
- `createdAt` — kiedy powstało zaproszenie.
- `acceptedAt` — kiedy podopieczny się zgodził.
- `sharesWeightAndGym` — podopieczny pozwala temu trenerowi widzieć i zmieniać wagę ciała i domyślną siłownię (ADR 175). Domyślnie false: przy każdej wcześniejszej współpracy i przyjęciu ze starszej aplikacji.
- `endedAt` — kiedy któraś ze stron zakończyła współpracę.

## Niezmienniki

- Najwyżej jeden wiersz `ACTIVE` na `clientUserId`: częściowy indeks unikalny `coach_links_one_active_coach`, który jest tylko w migracji (Prisma nie umie go zapisać).
- `codeHash` jest unikalny.
- Dostęp daje trenerowi tylko wiersz `ACTIVE`, sprawdzany przy każdym żądaniu.
- Usuwany razem z którymkolwiek użytkownikiem (`onDelete: Cascade`); przeterminowane zaproszenia znikają, gdy trener tworzy nowe.
- Niesynchronizowana: brak wyzwalacza, odczyt przez REST (`/api/coach`).
