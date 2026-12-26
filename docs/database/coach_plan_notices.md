# coach_plan_notices

Purpose: One row is one message to a trainee about a change their coach sent (ADR 074), or an admin made (ADR 108).

## Columns

- `id` — primary key (UUID).
- `clientUserId` — the trainee who reads it (`users.id`).
- `coachUserId` — the coach or admin who sent it; NULL after that account is deleted.
- `coachName` — the coach's name at that time, or `Administrator GymGate`.
- `planKey` — the plan: `programId` of a plan with days, else the plan's id. Not a foreign key: the plan may be gone.
- `planName` — the plan's name at that time.
- `kind` — `CREATED`, `UPDATED`, `DELETED` or `ACTIVATED`.
- `version` — the version the plan moved to; NULL when the change started none.
- `changes` — what changed per day (`PlanChanges` in `planChanges.ts`), written when sent: a deleted day loses its versions.
- `activePlanName` — set when this change also made the plan the active one.
- `createdAt` — when it was sent.
- `seenAt` — when the trainee closed it; NULL = unread.

## Invariants

- Rows stay after they are read: sync compares `createdAt` with the time of a late offline change of the same plan, and an older change loses.
- Written in the same transaction as the change of the plan.
- Deleted with the trainee (`onDelete: Cascade`); the coach's deletion only clears `coachUserId`.
- Not synced: no trigger, read over REST (`GET /api/coach/me`).

---

<!-- PL -->

# coach_plan_notices

Cel: Jeden wiersz to jedna wiadomość dla podopiecznego o zmianie, którą wysłał trener (ADR 074) albo zrobił admin (ADR 108).

## Kolumny

- `id` — klucz główny (UUID).
- `clientUserId` — podopieczny, który ją czyta (`users.id`).
- `coachUserId` — trener albo admin, który ją wysłał; NULL po usunięciu tego konta.
- `coachName` — imię i nazwisko trenera z tamtej chwili albo `Administrator GymGate`.
- `planKey` — plan: `programId` planu z dniami albo id planu. Bez klucza obcego: planu może już nie być.
- `planName` — nazwa planu z tamtej chwili.
- `kind` — `CREATED`, `UPDATED`, `DELETED` albo `ACTIVATED`.
- `version` — wersja, na którą przeszedł plan; NULL, gdy zmiana nie zaczęła nowej.
- `changes` — co się zmieniło w którym dniu (`PlanChanges` w `planChanges.ts`), zapisane przy wysłaniu: usunięty dzień traci swoje wersje.
- `activePlanName` — ustawione, gdy zmiana uczyniła też ten plan aktywnym.
- `createdAt` — kiedy ją wysłano.
- `seenAt` — kiedy podopieczny ją zamknął; NULL = nieprzeczytana.

## Niezmienniki

- Wiersze zostają po przeczytaniu: synchronizacja porównuje `createdAt` z czasem spóźnionej zmiany offline tego samego planu i starsza zmiana przegrywa.
- Zapisywana w tej samej transakcji co zmiana planu.
- Usuwana z podopiecznym (`onDelete: Cascade`); usunięcie konta trenera tylko czyści `coachUserId`.
- Niesynchronizowana: brak wyzwalacza, odczyt przez REST (`GET /api/coach/me`).
