---
paths: [docs/processes/*/e2e/**, backend/postman/**, mobile/tools/**]
owner: @mateuszciolkowski
---

# Test account on the shared database

## How it works

Dev and prod share one database with real users' data. Every manual or agent test against the dev or prod site, app or API runs on one dedicated account, and on no other:

- Email: `gymgate-test@example.com`, name: Test Claude, user id `5ba2223f-387d-431f-b988-bdd05bab93b4`, not an admin. Created 2026-12-22 through `POST /api/auth/register`.
- Password: in the macOS Keychain of the owner's machine, never in the repository (it is public). Read it with `security find-generic-password -s gymgate-test-account -w`.
- Log in: the normal login form of the PWA or the app, or `POST /api/auth/login` with `{ email, password }`; the same account works on `gymgate-api.mateuszciolkowski.pl` and `gymgate-api-dev.mateuszciolkowski.pl`.

```bash
P=$(security find-generic-password -s gymgate-test-account -w)
TOKEN=$(jq -n --arg p "$P" '{email: "gymgate-test@example.com", password: $p}' |
  curl -s -H 'content-type: application/json' --data @- https://gymgate-api-dev.mateuszciolkowski.pl/api/auth/login | jq -r .data.token)
```

Rules:

- Never log in as, write as, or change the data of another user, the owner included.
- Never delete or edit records the test account did not create: exercises (built-in and other people's), plans, workouts, gyms, photos, users.
- Delete only records the test account created itself, only through the app or the API while logged in as it, and check the id and the author first. Never with SQL, a script or a bulk delete.
- Before a test, note what it will create; afterwards remove only that, or leave it.
- Never give the account admin rights: an admin can edit and delete the shared catalogue.
- Never publish from it: no public plans (`isPublic: true`), other users would see them.
- Do not delete the account.
- Automated and destructive tests stay on a local throwaway database.

An account with a lot of data: `cd backend && GYMGATE_PASSWORD='…' npx tsx scripts/seed-demo-account.ts --email <account> --api <url> [--weeks 78]` fills one account through the API (plans, gyms, weights, about 280 workouts). It refuses admin accounts and accounts with workouts it did not make; a second run changes nothing.

## Fragile spots

- The address is on a reserved domain with no mailbox, so password reset and email change do not work. If the password is lost, ask the owner.
- Login and registration are rate limited; reuse the token instead of logging in for every request.

## Where to look

- Database safety and backups: `docs/areas/two-clients.md`.
- Local end-to-end runs: `docs/processes/README.md`.

---

<!-- PL -->

# Konto testowe na wspólnej bazie

## Jak to działa

Dev i prod mają jedną wspólną bazę z danymi prawdziwych użytkowników. Każdy test ręczny lub wykonywany przez agenta na stronie, w aplikacji lub w API dev albo prod odbywa się na jednym wydzielonym koncie i na żadnym innym:

- Email: `gymgate-test@example.com`, nazwa: Test Claude, id użytkownika `5ba2223f-387d-431f-b988-bdd05bab93b4`, bez uprawnień admina. Założone 2026-12-22 przez `POST /api/auth/register`.
- Hasło: w pęku kluczy macOS (Keychain) na komputerze właściciela, nigdy w repozytorium (jest publiczne). Odczyt: `security find-generic-password -s gymgate-test-account -w`.
- Logowanie: zwykły formularz logowania w PWA lub aplikacji albo `POST /api/auth/login` z `{ email, password }`; to samo konto działa na `gymgate-api.mateuszciolkowski.pl` i `gymgate-api-dev.mateuszciolkowski.pl`.

```bash
P=$(security find-generic-password -s gymgate-test-account -w)
TOKEN=$(jq -n --arg p "$P" '{email: "gymgate-test@example.com", password: $p}' |
  curl -s -H 'content-type: application/json' --data @- https://gymgate-api-dev.mateuszciolkowski.pl/api/auth/login | jq -r .data.token)
```

Zasady:

- Nigdy nie loguj się na konto innego użytkownika, nie zapisuj w jego imieniu i nie zmieniaj jego danych; dotyczy to też właściciela.
- Nigdy nie usuwaj ani nie edytuj rekordów, których nie utworzyło konto testowe: ćwiczeń (wbudowanych i cudzych), planów, treningów, siłowni, zdjęć, użytkowników.
- Usuwaj tylko rekordy utworzone przez samo konto testowe, tylko przez aplikację lub API po zalogowaniu na nie, po sprawdzeniu id i autora. Nigdy SQL-em, skryptem ani masowo.
- Przed testem zanotuj, co utworzy; po teście usuń tylko to albo zostaw.
- Nigdy nie nadawaj temu kontu uprawnień admina: admin może edytować i usuwać wspólny katalog.
- Niczego z niego nie publikuj: żadnych planów publicznych (`isPublic: true`), bo zobaczyliby je inni użytkownicy.
- Nie usuwaj tego konta.
- Testy automatyczne i destrukcyjne zostają na lokalnej, jednorazowej bazie.

Konto z dużą ilością danych: `cd backend && GYMGATE_PASSWORD='…' npx tsx scripts/seed-demo-account.ts --email <account> --api <url> [--weeks 78]` wypełnia jedno konto przez API (plany, siłownie, wagi, około 280 treningów). Odmawia dla kont admina i kont z treningami, których samo nie zrobiło; drugie uruchomienie niczego nie zmienia.

## Wrażliwe miejsca

- Adres jest w zarezerwowanej domenie bez skrzynki, więc reset hasła i zmiana adresu email nie działają. Gdy hasło przepadnie, zapytaj właściciela.
- Logowanie i rejestracja mają limit prób; używaj ponownie tokenu zamiast logować się przy każdym żądaniu.

## Gdzie szukać

- Bezpieczeństwo bazy i kopie zapasowe: `docs/areas/two-clients.md`.
- Lokalne testy end-to-end: `docs/processes/README.md`.
