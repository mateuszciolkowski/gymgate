---
paths: [frontend/src/**, mobile/src/**, mobile/app/**, backend/src/**, backend/prisma/**, shared/parity/**]
owner: @mateuszciolkowski
---

# Two clients, one backend

## How it works

The PWA (`frontend/`, React 19 + Vite) and the native app (`mobile/`, Expo + React Native, offline-first) are both supported, long term, at the same time. They share one backend, one database and the same user accounts, and one person can use both in parallel on the same account. Every change must keep both working. Never treat one of them as legacy.

**Domain logic exists twice**

- PWA: `frontend/src/`. App: `mobile/src/domain/` (ported logic, plus stats computed locally in `mobile/src/domain/stats.ts`; the server rebuilds `ExerciseUserStats`).
- A behaviour change goes into both clients and, where it applies, the backend. A deliberate difference is recorded in `mobile/docs/DECYZJE.md`. Feature parity checklist: `mobile/docs/PARYTET.md`.

**Features: always build both clients**

Every new feature or behaviour change goes into the PWA and the app in the same branch, with tests in each, unless the owner explicitly says otherwise or the feature only makes sense on one platform (e.g. Live Activity). Then say so and record it in `mobile/docs/DECYZJE.md`.

**Bug reports: always check both clients**

Whenever the owner reports a bug, in either client or the backend, before fixing:

1. Find the root cause in the client where it was reported.
2. Check whether the same bug exists in the other client: find the counterpart code (PWA `frontend/src/` ↔ app `mobile/src/`, same feature or ported domain function in `mobile/src/domain/`) and the shared backend path. Read it, do not assume.
3. If the cause is in the backend, both clients are affected by definition: fix it once there.
4. Fix every client that has the bug in the same change, with a test in each. If the other client does not have it, say so in the reply with the reason (e.g. "the PWA has no drawer swipe gesture", "logic lives only in the app's local stats").
5. In the reply, always state: where the bug was, whether it also affected the other client, and what was fixed where.

Platform-only bugs (e.g. a React Native worklet crash, an iOS keyboard issue, a browser-only CSS issue) still get step 2, answered briefly.

**Sync and offline**

- The app writes every change to local SQLite plus an outbox in one transaction and syncs later; the PWA keeps its own IndexedDB queue. Conflict rule: the newer change (`at`) wins per record; older ones come back as `superseded`, permanent failures as `rejected`.
- Protocol: `backend/src/modules/sync/API.md` and `mobile/docs/PLAN.md` section 5. A change to a push operation or the pull shape updates both sides and the protocol tests.

**Enforcement**

- A Claude Code hook (`.claude/hooks/check-two-clients.sh`, wired through `custom.hooks` in `.ai/blueprint.json`) blocks a `git commit` that changes client logic in only one of `frontend/src` and `mobile/src|mobile/app`. Fix the other client, or put `Only-PWA: <reason>` / `Only-app: <reason>` in the commit message and tell the owner why.
- Shared parity fixtures in `shared/parity/*.json` run in both test suites (`frontend/src/utils/parity.test.ts`, `mobile/src/domain/parity.test.ts`). Logic that exists in both clients gets a fixture; change the fixture first, then make both suites pass.

## Fragile spots

- **Backend contract.** Endpoints used by the PWA stay backward compatible. Contract changes are additive (new optional fields, new endpoints). Removing or changing the meaning of a field needs a plan for both clients.
- **Migrations are additive.** No dropping or renaming columns or tables either client reads. Installed app versions cannot be force-updated, so old app builds must keep working too.
- **Sync log.** Every write path, old or new, must reach the sync log. Postgres triggers write `sync_changes` for the synced tables. A new synced table or column needs: the trigger, `GET /api/sync/pull` support, a `POST /api/sync/push` operation if the app writes it, and the matching local schema in `mobile/src/db/`.
- **Same result from both write paths.** Writes from the PWA's REST endpoints and from the app's sync push must give the same result in the database (same validation, same cascades, same stats rebuild).
- **Database safety.** Before any migration (`prisma migrate dev/deploy`, `prisma db push`), database reset, dangerous SQL, destructive seed or bulk data modification, run `npm run --prefix backend backup:sql` and verify that the new timestamped `.sql` file is in `backend/backups/`. See `.agent/skills/pre-destructive-backup/SKILL.md`.
- **Deployment.** Backend deploys (Railway, `prisma migrate deploy` on merge to `main`) affect both clients at once. Back up the production database first. Checklist and rollback: `mobile/docs/WDROZENIE_BACKENDU.md`.
- **Least tested cases:** editing the same record in both clients, and offline work in the app while the PWA is used.
- **Branches.** Start every task on a new branch from the latest `dev` (`feat/…`, `fix/…`, `chore/…`). `mobile-migration` is finished and merged; do not commit to it.

## Where to look

Testing a change that touches shared behaviour:

- Backend: `npm test` and `npm run test:integration` in `backend/` (local DB only).
- PWA against the changed backend: `npm test` in `frontend/` and the smoke test `mobile/tools/pwa-smoke/smoke.mjs`.
- App: `npm run typecheck`, `npm run lint`, `npm test` in `mobile/`; against a local backend: `npm run test:protocol` (sync protocol) and `npm run test:parity` (local stats vs server).

Documents:

- Mobile work context, status and decisions: `MIGRACJA_MOBILE.md`, `mobile/docs/STATUS.md`, `mobile/docs/DECYZJE.md`.
- Sync protocol: `backend/src/modules/sync/API.md`, `mobile/docs/PLAN.md` section 5.
- PWA offline queue: `docs/modules/offline-sync.md`, `frontend/docs/OFFLINE.md`.
- Runtimes: `mobile/` needs Node 24 (Expo SDK 58); `backend/` and `frontend/` use Node 20.
- After any API logic change, update the module's `backend/src/modules/<module>/API.md`, `docs/api/openapi.yaml`, and `backend/postman/GymGate_API_Explorer.postman_collection.json` if the request/response contract or the test flow changed. Mention the updates in the PR description.

---

<!-- PL -->

# Dwa klienty, jeden backend

## Jak to działa

PWA (`frontend/`, React 19 + Vite) i aplikacja natywna (`mobile/`, Expo + React Native, offline-first) są obie wspierane długoterminowo i równocześnie. Współdzielą jeden backend, jedną bazę danych i te same konta użytkowników, a jedna osoba może używać obu równolegle na tym samym koncie. Każda zmiana musi zachować działanie obu. Nigdy nie traktuj żadnej z nich jako legacy.

**Logika domenowa istnieje dwa razy**

- PWA: `frontend/src/`. Aplikacja: `mobile/src/domain/` (przeniesiona logika oraz statystyki liczone lokalnie w `mobile/src/domain/stats.ts`; serwer przebudowuje `ExerciseUserStats`).
- Zmiana zachowania trafia do obu klientów i, tam gdzie ma to zastosowanie, do backendu. Celową różnicę zapisuje się w `mobile/docs/DECYZJE.md`. Lista kontrolna parytetu funkcjonalności: `mobile/docs/PARYTET.md`.

**Funkcjonalności: zawsze buduj oba klienty**

Każda nowa funkcjonalność lub zmiana zachowania trafia do PWA i do aplikacji w tym samym branchu, z testami w każdym z klientów, chyba że właściciel wyraźnie powie inaczej albo funkcjonalność ma sens tylko na jednej platformie (np. Live Activity). Wtedy powiedz o tym i zapisz to w `mobile/docs/DECYZJE.md`.

**Zgłoszenia błędów: zawsze sprawdzaj oba klienty**

Za każdym razem, gdy właściciel zgłasza błąd, w którymkolwiek kliencie lub w backendzie, przed naprawą:

1. Znajdź przyczynę źródłową w kliencie, w którym błąd zgłoszono.
2. Sprawdź, czy ten sam błąd występuje w drugim kliencie: znajdź odpowiadający kod (PWA `frontend/src/` ↔ aplikacja `mobile/src/`, ta sama funkcjonalność lub przeniesiona funkcja domenowa w `mobile/src/domain/`) oraz wspólną ścieżkę w backendzie. Przeczytaj go, nie zakładaj.
3. Jeśli przyczyna leży w backendzie, z definicji dotyczy to obu klientów: napraw ją tam raz.
4. Napraw każdego klienta, który ma ten błąd, w tej samej zmianie, z testem w każdym. Jeśli drugi klient go nie ma, napisz o tym w odpowiedzi wraz z powodem (np. „PWA nie ma gestu przeciągnięcia szuflady”, „logika żyje tylko w lokalnych statystykach aplikacji”).
5. W odpowiedzi zawsze podaj: gdzie był błąd, czy dotyczył też drugiego klienta i co zostało naprawione gdzie.

Błędy specyficzne dla jednej platformy (np. crash workletu React Native, problem z klawiaturą na iOS, problem z CSS występujący tylko w przeglądarce) również przechodzą krok 2, z krótką odpowiedzią.

**Synchronizacja i offline**

- Aplikacja zapisuje każdą zmianę do lokalnego SQLite oraz do outboxa w jednej transakcji i synchronizuje później; PWA utrzymuje własną kolejkę w IndexedDB. Reguła konfliktów: dla danego rekordu wygrywa nowsza zmiana (`at`); starsze wracają jako `superseded`, trwałe niepowodzenia jako `rejected`.
- Protokół: `backend/src/modules/sync/API.md` oraz `mobile/docs/PLAN.md`, sekcja 5. Zmiana operacji push lub kształtu pull aktualizuje obie strony i testy protokołu.

**Egzekwowanie**

- Hook Claude Code (`.claude/hooks/check-two-clients.sh`, podpięty przez `custom.hooks` w `.ai/blueprint.json`) blokuje `git commit`, który zmienia logikę klienta tylko w jednym z `frontend/src` i `mobile/src|mobile/app`. Popraw drugiego klienta albo umieść `Only-PWA: <reason>` / `Only-app: <reason>` w treści commita i powiedz właścicielowi dlaczego.
- Wspólne fixture'y parytetu w `shared/parity/*.json` uruchamiają się w obu zestawach testów (`frontend/src/utils/parity.test.ts`, `mobile/src/domain/parity.test.ts`). Logika, która istnieje w obu klientach, dostaje fixture; najpierw zmień fixture, potem spraw, by oba zestawy przechodziły.

## Wrażliwe miejsca

- **Kontrakt backendu.** Endpointy używane przez PWA pozostają wstecznie kompatybilne. Zmiany kontraktu są addytywne (nowe opcjonalne pola, nowe endpointy). Usunięcie pola lub zmiana jego znaczenia wymaga planu dla obu klientów.
- **Migracje są addytywne.** Żadnego usuwania ani zmieniania nazw kolumn lub tabel, które czyta którykolwiek klient. Nie da się wymusić aktualizacji zainstalowanych wersji aplikacji, więc stare buildy aplikacji też muszą dalej działać.
- **Sync log.** Każda ścieżka zapisu, stara czy nowa, musi trafić do sync logu. Triggery Postgresa zapisują `sync_changes` dla synchronizowanych tabel. Nowa synchronizowana tabela lub kolumna wymaga: triggera, obsługi w `GET /api/sync/pull`, operacji `POST /api/sync/push`, jeśli zapisuje ją aplikacja, oraz odpowiadającego schematu lokalnego w `mobile/src/db/`.
- **Ten sam wynik z obu ścieżek zapisu.** Zapisy z endpointów REST PWA i z sync push aplikacji muszą dać ten sam wynik w bazie danych (ta sama walidacja, te same kaskady, ta sama przebudowa statystyk).
- **Bezpieczeństwo bazy danych.** Przed każdą migracją (`prisma migrate dev/deploy`, `prisma db push`), resetem bazy danych, niebezpiecznym SQL-em, destrukcyjnym seedem lub masową modyfikacją danych uruchom `npm run --prefix backend backup:sql` i sprawdź, czy nowy plik `.sql` ze znacznikiem czasu jest w `backend/backups/`. Zobacz `.agent/skills/pre-destructive-backup/SKILL.md`.
- **Wdrożenie.** Wdrożenia backendu (Railway, `prisma migrate deploy` przy merge'u do `main`) wpływają na oba klienty naraz. Najpierw zrób kopię zapasową produkcyjnej bazy danych. Lista kontrolna i rollback: `mobile/docs/WDROZENIE_BACKENDU.md`.
- **Najsłabiej przetestowane przypadki:** edycja tego samego rekordu w obu klientach oraz praca offline w aplikacji w czasie, gdy używana jest PWA.
- **Branche.** Każde zadanie zaczynaj na nowym branchu z najnowszego `dev` (`feat/…`, `fix/…`, `chore/…`). `mobile-migration` jest zakończony i zmergowany; nie commituj do niego.

## Gdzie szukać

Testowanie zmiany, która dotyka wspólnego zachowania:

- Backend: `npm test` i `npm run test:integration` w `backend/` (tylko lokalna baza).
- PWA względem zmienionego backendu: `npm test` w `frontend/` oraz smoke test `mobile/tools/pwa-smoke/smoke.mjs`.
- Aplikacja: `npm run typecheck`, `npm run lint`, `npm test` w `mobile/`; względem lokalnego backendu: `npm run test:protocol` (protokół synchronizacji) i `npm run test:parity` (lokalne statystyki kontra serwer).

Dokumenty:

- Kontekst prac nad aplikacją mobilną, status i decyzje: `MIGRACJA_MOBILE.md`, `mobile/docs/STATUS.md`, `mobile/docs/DECYZJE.md`.
- Protokół synchronizacji: `backend/src/modules/sync/API.md`, `mobile/docs/PLAN.md`, sekcja 5.
- Kolejka offline PWA: `docs/modules/offline-sync.md`, `frontend/docs/OFFLINE.md`.
- Środowiska uruchomieniowe: `mobile/` wymaga Node 24 (Expo SDK 58); `backend/` i `frontend/` używają Node 20.
- Po każdej zmianie logiki API zaktualizuj `backend/src/modules/<module>/API.md` danego modułu, `docs/api/openapi.yaml` oraz `backend/postman/GymGate_API_Explorer.postman_collection.json`, jeśli zmienił się kontrakt żądania/odpowiedzi lub przebieg testów. Wspomnij o tych aktualizacjach w opisie PR.
