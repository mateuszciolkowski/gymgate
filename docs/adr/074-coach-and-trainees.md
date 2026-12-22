---
paths: [backend/src/modules/coach/**, backend/src/modules/sync/sync.service.ts, frontend/src/features/coach/**, mobile/src/features/coach/**, shared/parity/coachChanges.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-22
---

# ADR-074 – A Coach Changes the Trainee's Own Plans, With One Notice per Change

## Context

The owner arranges plans for other people and today has to sign in to their accounts (#419). He asked (22.12.2026) for a coach role instead of an admin panel: the coach manages the plans of trainees and follows their progress, the trainee sees only who the coach is and a one-time message with what changed.

## Decision

1. **The plan stays a row of the trainee** (`creatorUserId`). The coach gets the right to change it. Sync, offline work, history and installed app builds stay as they are.
2. **Consent.** The coach sends a single-use code, valid 7 days; the trainee accepts it. One active coach per person; either side ends the link at once. Anyone may be a coach.
3. **One send = one transaction, at most one new version, one notice.** A new version starts only when exercises, their order or the set of days changed. The notice stores what changed, because a deleted day loses its versions.
4. **No silent overwrite.** The coach's request carries the times of the days it started from; a difference is a 409. An offline change of the trainee made before the send loses (edit, new version, deletion, active plan; a new day of that plan is refused, so a deleted plan does not come back); a later one wins. Accounts without a coach are not affected.
5. **The coach deletes any plan except the active one** (owner's decision).
6. **The coach never gets** the e-mail, phone, body weight, gyms, machines, notes or a running workout, and cannot put their own private exercise into a trainee's plan.
7. **No sets or repetitions in plans** (owner's decision).

## Alternatives considered

- One plan of the coach assigned to many people: one change for all, but no change for one person, and plan visibility, sync and versions would need rebuilding.
- The coach signing in as the trainee: shows everything and can start or delete a workout by accident.

## Consequences

- The same change for five people is five sends.
- Notices are kept after they are read: sync needs their times.
- Links and notices are read over REST, so the trainee sees a message only when online.
- **Guardrail:** `coach.itest.ts` (access, atomic send, conflict, late offline changes) and `shared/parity/coachChanges.json`.

<!-- PL -->

# ADR-074 – Trener zmienia własne plany podopiecznego, jedna wiadomość na zmianę

## Kontekst

Właściciel układa plany innym osobom i dziś musi logować się na ich konta (#419). Poprosił (22.12.2026) o rolę trenera zamiast panelu admina: trener zarządza planami podopiecznych i śledzi ich postępy, a podopieczny widzi tylko, kto jest jego trenerem, i jednorazową wiadomość, co się zmieniło.

## Decyzja

1. **Plan zostaje wierszem podopiecznego** (`creatorUserId`). Trener dostaje prawo go zmieniać. Synchronizacja, praca offline, historia i zainstalowane wersje aplikacji zostają bez zmian.
2. **Zgoda.** Trener wysyła jednorazowy kod, ważny 7 dni; podopieczny go przyjmuje. Jeden aktywny trener na osobę; każda strona kończy współpracę od razu. Trenerem może być każdy.
3. **Jedna wysyłka = jedna transakcja, najwyżej jedna nowa wersja, jedna wiadomość.** Nowa wersja zaczyna się tylko, gdy zmieniły się ćwiczenia, ich kolejność albo zestaw dni. Wiadomość zapisuje, co się zmieniło, bo usunięty dzień traci swoje wersje.
4. **Bez cichego nadpisania.** Żądanie trenera niesie czasy dni, od których zaczął; różnica to 409. Zmiana offline podopiecznego zrobiona przed wysyłką przegrywa (edycja, nowa wersja, usunięcie, aktywny plan; nowy dzień tego planu jest odrzucany, więc usunięty plan nie wraca); późniejsza wygrywa. Kont bez trenera to nie dotyczy.
5. **Trener usuwa każdy plan oprócz aktywnego** (decyzja właściciela).
6. **Trener nigdy nie dostaje** e-maila, telefonu, wagi ciała, siłowni, maszyn, notatek ani trwającego treningu i nie może wstawić do planu podopiecznego własnego prywatnego ćwiczenia.
7. **Bez serii i powtórzeń w planach** (decyzja właściciela).

## Rozważone alternatywy

- Jeden plan trenera przypisany wielu osobom: jedna zmiana dla wszystkich, ale bez zmian dla jednej osoby i z przebudową widoczności planów, synchronizacji i wersji.
- Trener loguje się jako podopieczny: widzi wszystko i może przypadkiem zacząć albo usunąć trening.

## Konsekwencje

- Ta sama zmiana u pięciu osób to pięć wysyłek.
- Wiadomości zostają po przeczytaniu: synchronizacja potrzebuje ich czasów.
- Powiązania i wiadomości idą przez REST, więc podopieczny widzi wiadomość tylko online.
- **Zabezpieczenie:** `coach.itest.ts` (dostęp, wysyłka w całości, konflikt, spóźnione zmiany offline) i `shared/parity/coachChanges.json`.
