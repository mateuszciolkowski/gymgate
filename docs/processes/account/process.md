---
id: account
diagrams:
  - overview
  - stage-password
  - stage-profile
collection: account.postman_collection.json
code:
  - backend/src/modules/auth/auth.routes.ts
  - backend/src/modules/auth/auth.controller.ts
  - backend/src/modules/auth/auth.schema.ts
  - backend/src/modules/auth/auth.service.ts
  - backend/src/modules/auth/auth.account.service.ts
  - backend/src/modules/auth/auth.mobile.service.ts
  - backend/src/modules/auth/authToken.repository.ts
  - backend/src/modules/auth/refreshToken.repository.ts
  - backend/src/modules/user/user.routes.ts
  - backend/src/modules/user/user.controller.ts
  - backend/src/modules/user/user.service.ts
  - backend/src/modules/user/user.repository.ts
  - backend/src/common/middleware/auth.ts
  - backend/src/common/middleware/rateLimit.ts
  - backend/src/common/mailer.ts
  - frontend/src/contexts/AuthContext.tsx
  - backend/src/modules/user/bodyWeights.ts
  - backend/src/modules/user/timedExercises.ts
  - backend/src/modules/user/hintSettings.ts
  - backend/src/modules/user/trainingSettings.ts
  - frontend/src/features/bodyWeight/useBodyWeight.ts
  - mobile/src/db/repositories/profile.ts
  - frontend/src/utils/account.ts
  - frontend/src/features/auth/components/LoginScreen.tsx
  - frontend/src/features/auth/components/RegisterScreen.tsx
  - frontend/src/features/auth/components/ForgotPasswordScreen.tsx
  - frontend/src/features/auth/components/ResetPasswordScreen.tsx
  - frontend/src/features/auth/components/ConfirmEmailScreen.tsx
  - frontend/src/features/menu/components/AccountScreen.tsx
  - mobile/src/session/session.ts
  - mobile/src/features/auth/authenticate.ts
  - mobile/src/features/auth/logout.ts
  - mobile/src/features/auth/ForgotPasswordScreen.tsx
  - mobile/src/features/settings/AccountModals.tsx
  - mobile/src/features/settings/DeleteAccountModal.tsx
  - mobile/src/features/settings/settingsActions.ts
---

# Account and session

## How it works, step by step

Pictures: [`overview.svg`](diagrams/en/overview.svg) (sign up, sign in, the session, signing
out, deleting the account), [`stage-password.svg`](diagrams/en/stage-password.svg) (changing
and resetting the password) and [`stage-profile.svg`](diagrams/en/stage-profile.svg) (profile,
e-mail address, data export); Polish: [pl](diagrams/pl/overview.svg),
[pl](diagrams/pl/stage-password.svg), [pl](diagrams/pl/stage-profile.svg). One account works
in both clients, the browser (PWA) and the phone app; an account has no status of its own, only
sessions that start and end.

1. **Sign up.** You give your first name, e-mail and a password (at least 8 characters, with a letter and a digit)
   and accept the terms. A last name and a phone can be added later in the profile (#171). You are signed in at once and get a
   welcome mail. An e-mail that already has an account is refused.
2. **Sign in.** E-mail and password, in either client. Capital letters in the e-mail do not
   matter.
3. **Staying signed in in the browser.** The browser's session lasts 90 days. At every start the
   PWA checks it with the server, and once a day, when online, it swaps it for a fresh 90-day
   one, so an active user is never signed out at the gym.
4. **Staying signed in in the app.** The app holds a short pass (one hour) and a long one (180
   days). When the short one runs out, the app trades the long one for a new pair. Every long
   pass is used once; if an older one shows up again, the system takes it as stolen and ends
   that login on that phone.
5. **Signing out.** In the app the server ends that login; in the browser signing out only
   forgets the session and the local data on that device, and the server is not asked. In both
   clients feedback reports written offline are sent first, and the ones that still cannot go
   count with the unsent changes, so the user chooses to keep them or drop them. A cache reset in
   the browser keeps them.
6. **Password.** Signed in, you change it by giving the current one and a new one: every other
   device is signed out, this one stays. Forgotten, you ask for a link by e-mail (in either
   client); the link opens a page of the PWA, valid 60 minutes and only once, where you set a
   new password; then every session everywhere is signed out.
   A new password also cancels a change of address that still waits for its link.
7. **E-mail address.** You give your password and the new address; the system mails a link to
   the new address, valid 24 hours. The address changes only when the link is opened (a PWA
   page); the old address is told when it is asked for and when it happens.
8. **Profile.** First name, last name and phone can be changed in either client, and so
   can the default gym (Ustawienia → Siłownia i jednostki), which every new workout gets, and the weekly goal
   with its history (ADR 022). Body weight is an optional log, one entry a day, behind the "Zapisywanie wagi" switch (ADR 053; off unless
   the account has a weight): the fixed third "Waga" tile of the summary card on Treningi (ADR 045; tap to add today's weight) and the Waga screen (Ustawienia → Cel i waga → Twoja waga)
   with a chart of the logged days and a note when the last entry is over 30 days old (ADR 038).
9. **Your data.** In the PWA you can download everything the account holds as one file.
10. **Deleting the account.** With your password, in either client. The account and all its
    data disappear at once and a goodbye mail is sent.

A wrong password never signs you out: the action is refused and the session stays. Every
refusal is in the rules below, with its HTTP status and message, and has a request in the e2e
collection.

The rest of this section is the technical description.

## Purpose

Who the user is, for both clients and one backend (ADR
[006](../../adr/006-two-clients-one-backend.md)): accounts (`users`), the PWA's long JWT, the
app's short JWT with a rotating refresh token (`refresh_tokens`), and the one-time tokens of the
mail links (`auth_tokens`). Every other process starts from a session made here.

## Triggers

| Step | PWA | App |
|---|---|---|
| Sign up | `POST /api/auth/register` | `POST /api/auth/mobile/register` |
| Sign in | `POST /api/auth/login` | `POST /api/auth/mobile/login` |
| Check the session at start | `GET /api/auth/me` | none: the app opens from its local database |
| Keep the session | `POST /api/auth/renew`, once a day | `POST /api/auth/mobile/refresh`, on a missing or refused access token |
| Sign out | none: local only | `POST /api/auth/mobile/logout` |
| Change the password | `POST /api/auth/change-password` | the same, with `refreshToken` |
| Forgotten password | `POST /api/auth/forgot-password`, then `POST /api/auth/reset-password` on the page of the link | `POST /api/auth/forgot-password`; the link opens the PWA page |
| Change the e-mail | `POST /api/auth/change-email`, then `POST /api/auth/confirm-email` on the page of the link | `POST /api/auth/change-email`; the link opens the PWA page |
| Edit the profile | `PATCH /api/auth/me` | the same |
| Export the data | `GET /api/auth/export` | none |
| Delete the account | `DELETE /api/auth/account` | the same |

`GET /api/users/{id}` exists, but neither client calls it: the owner or an administrator may
read a user without the password hash; anyone else gets `403` "Brak uprawnień do danych tego
użytkownika".

## Rules

Every answer is `{ success, data }` or `{ success: false, error }`. A body that fails its schema
is `400` with `error` "Nieprawidłowe dane" and the field messages in `details`.

### Sign up and sign in

- Fields: `email` (a valid address, at most 254 characters, stored lower-case), `password` (at
  least 8 characters: "Hasło musi mieć co najmniej 8 znaków", with at least one letter and one digit:
  "Hasło musi zawierać literę i cyfrę" (#344; the same rule for reset and change, login keeps accepting old passwords); at most 72 bytes, because bcrypt reads
  no more: "Hasło jest za długie (maksymalnie 72 bajty)"), `firstName` (at least
  2 characters), optional `lastName` (empty or at least 2 characters, stored as an empty text
  when missing), `phone` and `termsVersion` (stored with `termsAcceptedAt`). The app
  may add `deviceId` and `deviceName`.
- An e-mail that has an account, whatever its capital letters: `409` "Użytkownik z tym emailem
  już istnieje".
- An account blocked in the admin panel (ADR 110), after a correct password: `403` "Konto jest
  zablokowane i czeka na usunięcie. Jeśli to pomyłka, napisz do nas."; open sessions get `401`.
- A wrong password or an unknown e-mail: `401` "Nieprawidłowy email lub hasło", the same message
  and the same bcrypt cost for both.
- The PWA gets `token` (JWT, 90 days). The app gets `accessToken` (the same JWT format, 1 hour,
  `accessTokenExpiresIn` 3600), `refreshToken` (43 random characters) and
  `refreshTokenExpiresAt` (now + 180 days).

### Sessions

- Every authenticated route checks the JWT and then the account: it must exist and the token's
  version must equal the account's `tokenVersion`. No token: `401` "Brak tokenu autoryzacji";
  a broken or expired token: `401` "Nieprawidłowy lub wygasły token"; a deleted account or an
  older version (after a password change or reset): `401` "Sesja wygasła. Zaloguj się
  ponownie.". A database failure during the check is `503`, never `401`.
- `POST /api/auth/renew` returns a fresh 90-day `token` for a valid session. The PWA calls it at
  most once a day, only online.
- `POST /api/auth/mobile/refresh` with `refreshToken` returns a new pair. The previous token
  stays valid until its successor has been used once (a lost answer can be retried); presenting
  it again replaces the unused successor. A token older than that revokes every token of that
  login (the family). Unknown, expired, revoked, or the account is gone: `401` "Nieprawidłowy
  lub wygasły token odświeżania". Other logins of the same account are not touched. The route
  has no rate limit.
- `POST /api/auth/mobile/logout` revokes the family of the given token and answers `200` with
  `data: null`, also for an unknown token. The access token already issued keeps working until
  it expires (at most 1 hour).

### Password

- Change: `currentPassword` and `newPassword` (the sign-up rules). A wrong current password is
  `403` "Nieprawidłowe hasło" (`403`, not `401`, so the client does not sign out). On success
  the password and `tokenVersion` change, every refresh token of the account is revoked and the
  answer is a new `token`: 90 days for the PWA; when the app sends its `refreshToken`, its own
  login (family) is kept and the token lasts 1 hour. A mail "GymGate: hasło zostało zmienione"
  is sent.
- Forgotten: `POST /api/auth/forgot-password` answers `200` with `data: null` whether or not the
  address has an account. For an account it mails a link valid 60 minutes; a new request
  replaces the previous link. At most 3 requests per hour per address, then `429`.
- Reset: `token` (20 to 200 characters) and `password`. A token that is unknown, used or
  expired is `400` "Link jest nieprawidłowy lub wygasł". On success it signs out every session
  of the account, the PWA's and the app's, and sends the same mail as a change.

### E-mail address

- Request: `password` and `newEmail`. Wrong password: `403` "Nieprawidłowe hasło"; the current
  address (capital letters ignored): `400` "To jest Twój obecny adres e-mail"; an address with
  an account: `409` "Użytkownik z tym emailem już istnieje". On success nothing changes yet: a
  link valid 24 hours goes to the new address; a new request replaces the previous link.
- Confirm: `POST /api/auth/confirm-email` with `token`, no session needed. Unknown, used or
  expired: `400` "Link jest nieprawidłowy lub wygasł"; the address was taken in the meantime:
  `409` "Użytkownik z tym emailem już istnieje". On success the answer is `{ email }`, the old
  address gets a notice with a link to reset the password, and every session stays valid.

### Profile and data export

- `PATCH /api/auth/me` with any of `firstName`, `lastName` (trimmed, at least 2 characters:
  "Imię musi mieć minimum 2 znaki", "Nazwisko musi mieć minimum 2 znaki"; an empty `lastName` clears it) and `phone` (`null` or
  an empty text clears it) and `defaultGymId` (a gym the user can see, else
  `404 Nie znaleziono siłowni`; `null` clears it) and `activePlanKey` (the active plan, a plan with days'
  `programId` or a plan id, 1–64 characters; `null` clears it, ADR 067; the app sends it as the sync op
  `profile.setActivePlan`) and `weeklyGoals` (`[{ week, goal }]`, weeks
  ascending, goal 1-7, merged into the stored goals by week, ADR 026) and `bodyWeight`
  (`{ date, kg }`, kg 20–400 in 0.1 steps, "Waga od 20 kg" / "Waga do 400 kg" / "Waga z dokładnością do 0,1 kg",
  `kg: null` removes that day; merged into `bodyWeights` by day, ADR 038; the app sends it as the sync op
  `profile.setBodyWeight`, offline too) and `exerciseTimed` (`{ exerciseId, timed }`, whether the user measures that
  exercise in time or in repetitions; merged into `timedExercises`, ADR 128; the app sends it as the sync op
  `profile.setExerciseTimed`) and `hintSettings` (the changed settings of the weight hints, merged into the stored ones,
  ADR 149; the app sends it as the sync op `profile.setHintSettings`) and `trainingSettings` (the same for the training
  settings, ADR 173, sync op `profile.setTrainingSettings`) returns the user without the password hash. The
  app calls it online only and stores the answer in its local profile. The PWA retries changed settings that did not get
  through when the connection is back and when it is opened again. An admin's view of a person (ADR 110) takes the hint and
  training settings over from `GET /api/auth/me` and sends none.
- `GET /api/auth/export` returns one JSON document: `exportedAt`, the profile, own exercises,
  own gyms and machines, workouts with items and sets, own plans, favourites, stats and pending notes. No password
  hash. The PWA saves it as a file.

### Account deletion

- `DELETE /api/auth/account` with `password`. No password: `400`; wrong password: `403`
  "Nieprawidłowe hasło", the session stays; the owner of the built-in catalogue: `403` "Tego
  konta nie można usunąć". On success the account and everything it owns go in one statement
  (foreign-key cascades), a mail "GymGate: konto zostało usunięte" is sent, and every token of
  the account answers `401` from then on. Global exercises and built-in plans stay.

### Rate limits

- `authRateLimiter`: 10 requests per 15 minutes per client address, then `429` "Zbyt wiele
  prób. Spróbuj ponownie później.". It is one budget shared by every route that has it: sign up
  and sign in in both clients, deletion, forgot and reset password, confirm e-mail, change
  password, change e-mail and export.
- `emailRateLimiter`: 3 forgotten-password requests per hour per address, whatever the client
  address, with the same message.
- The api trusts one proxy hop: the client address is the last entry of `X-Forwarded-For`.

## Side effects

- **Mail** (`common/mailer.ts`), sent in the background so a mail failure never changes the
  answer: welcome (sign up in either client), reset link, password changed (change and reset),
  confirmation link to the new address with a notice to the old one, e-mail changed (to the old address), account deleted.
  Without `RESEND_API_KEY` (the e2e stack) a mail is written to the api log.
- **Sync log:** every update of a `users` row (profile, confirmed e-mail, password) is logged by
  the trigger `gg_sync_users`; the app receives the profile through `GET /api/sync/pull`
  (process [sync](../sync/process.md)).
- **Refresh tokens** that expired or were revoked more than 30 days ago are purged at start and
  once a day (`purgeExpiredRefreshTokens`).

## What the e2e tests do not cover

- **Opening a mail link** (`gg:external = "smtp"`): `password.reset` with `gw.reset_link`, and
  `email.confirm` with `gw.email_link`. The e2e stack sends no mail and no test-only route reads
  the token (ADR [010](../../adr/010-business-processes-bpmn-and-postman.md)), so the successful
  reset and confirmation are not run; their refusal with a wrong link is.
- **Expiry on the real clock:** the 90-day, 1-hour, 180-day, 60-minute and 24-hour limits are
  asserted as values in the answers (token lifetime, expiry date), not waited for.
- **The clients' own behaviour:** the PWA's local sign-out, its once-a-day throttle of the
  renewal, and the app's single-flight refresh are client code, covered by their unit tests.
- **The built-in catalogue owner:** the seed stores its password unhashed, so nobody can sign in
  as it and its `403` cannot be reached through the API.

## Open questions

Found while writing this process; not decided, not in `docs/open-questions.md` yet:

- The shared `authRateLimiter` budget means a user who exports data or changes settings a few
  times may then be refused sign-in from the same address for 15 minutes. Intended?
- Sign up answers `409` for a known e-mail while forgotten password hides whether an account
  exists. Is the enumeration through sign up accepted?
- Sign up does not trim `firstName` (two spaces pass), while the profile edit does.
- PWA sign-out and app sign-out leave the already issued JWT valid (90 days for the PWA, up to
  1 hour for the app).

## ADRs

[006](../../adr/006-two-clients-one-backend.md) (two clients, one backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (this folder).

<!-- PL -->

# Konto i sesja

## Jak to działa, krok po kroku

Rysunki: [`overview.svg`](diagrams/pl/overview.svg) (rejestracja, logowanie, sesja,
wylogowanie, usunięcie konta), [`stage-password.svg`](diagrams/pl/stage-password.svg) (zmiana i
reset hasła) i [`stage-profile.svg`](diagrams/pl/stage-profile.svg) (profil, adres e-mail,
eksport danych); po angielsku: [en](diagrams/en/overview.svg),
[en](diagrams/en/stage-password.svg), [en](diagrams/en/stage-profile.svg). Jedno konto działa
w obu klientach, w przeglądarce (PWA) i w aplikacji na telefonie; konto nie ma własnego statusu,
tylko sesje, które się zaczynają i kończą.

1. **Rejestracja.** Podajesz imię, e-mail i hasło (co najmniej 8 znaków, w tym litera i cyfra) oraz akceptujesz
   regulamin. Nazwisko i telefon można dodać później w profilu (#171). Od razu jesteś zalogowany i dostajesz mail powitalny.
   E-mail, który ma już konto, zostaje odrzucony.
2. **Logowanie.** E-mail i hasło, w dowolnym kliencie. Wielkie litery w e-mailu nie mają
   znaczenia.
3. **Utrzymanie sesji w przeglądarce.** Sesja przeglądarki trwa 90 dni. Przy każdym starcie PWA
   sprawdza ją na serwerze, a raz na dobę, gdy jest internet, wymienia ją na świeżą na 90 dni,
   więc aktywny użytkownik nigdy nie zostaje wylogowany na siłowni.
4. **Utrzymanie sesji w aplikacji.** Aplikacja trzyma krótką przepustkę (godzina) i długą (180
   dni). Gdy krótka wygaśnie, aplikacja wymienia długą na nową parę. Każda długa przepustka
   działa raz; jeśli starsza pojawi się ponownie, system uznaje ją za skradzioną i kończy to
   logowanie na tym telefonie.
5. **Wylogowanie.** W aplikacji serwer kończy to logowanie; w przeglądarce wylogowanie tylko
   zapomina sesję i lokalne dane na tym urządzeniu, a serwer nie jest pytany. W obu klientach
   zgłoszenia napisane bez internetu idą najpierw, a te, których nadal nie da się wysłać, liczą
   się z niewysłanymi zmianami, więc użytkownik wybiera, czy je zostawić, czy porzucić. Reset
   pamięci podręcznej w przeglądarce je zachowuje.
6. **Hasło.** Zalogowany zmieniasz je, podając obecne i nowe: każde inne urządzenie zostaje
   wylogowane, to zostaje. Zapomniane: prosisz o link mailem (w dowolnym kliencie); link otwiera
   stronę PWA, ważny 60 minut i tylko raz, na której ustawiasz nowe hasło; wtedy każda sesja
   wszędzie zostaje wylogowana. Nowe hasło anuluje też zmianę adresu, która czeka na swój link.
7. **Adres e-mail.** Podajesz hasło i nowy adres; system wysyła link na nowy adres, ważny 24
   godziny. Adres zmienia się dopiero po otwarciu linku (strona PWA); stary adres dostaje
   powiadomienie przy prośbie i po zmianie.
8. **Profil.** Imię, nazwisko i telefon zmienisz w dowolnym kliencie, tak samo
   siłownię domyślną (Ustawienia → Siłownia i jednostki), którą dostaje każdy nowy trening, i cel tygodniowy
   z historią (ADR 022). Waga ciała to opcjonalny dziennik, jeden wpis na dzień, za przełącznikiem „Zapisywanie wagi” (ADR 053; wyłączony, chyba że
   konto ma wagę): stały trzeci kafelek „Waga” na karcie podsumowania na Treningach (ADR 045; dotknięcie dodaje dzisiejszą wagę) i ekran Waga (Ustawienia → Cel i waga → Twoja waga)
   z wykresem dni z wpisem i informacją, gdy ostatni wpis ma ponad 30 dni (ADR 038).
9. **Twoje dane.** W PWA pobierzesz wszystko, co ma konto, jako jeden plik.
10. **Usunięcie konta.** Z hasłem, w dowolnym kliencie. Konto i wszystkie jego dane znikają od
    razu, a na adres idzie mail pożegnalny.

Złe hasło nigdy nie wylogowuje: akcja jest odrzucona, a sesja zostaje. Każda odmowa jest w
regułach poniżej, ze statusem HTTP i komunikatem, i ma żądanie w kolekcji e2e.

Dalsza część to opis techniczny.

## Cel

Kim jest użytkownik, dla obu klientów i jednego backendu (ADR
[006](../../adr/006-two-clients-one-backend.md)): konta (`users`), długi JWT PWA, krótki JWT
aplikacji z rotowanym tokenem odświeżania (`refresh_tokens`) i jednorazowe tokeny linków z
maili (`auth_tokens`). Każdy inny proces zaczyna się od sesji powstałej tutaj.

## Wyzwalacze

| Krok | PWA | Aplikacja |
|---|---|---|
| Rejestracja | `POST /api/auth/register` | `POST /api/auth/mobile/register` |
| Logowanie | `POST /api/auth/login` | `POST /api/auth/mobile/login` |
| Sprawdzenie sesji przy starcie | `GET /api/auth/me` | brak: aplikacja otwiera się z lokalnej bazy |
| Utrzymanie sesji | `POST /api/auth/renew`, raz na dobę | `POST /api/auth/mobile/refresh`, gdy brak tokenu dostępu albo został odrzucony |
| Wylogowanie | brak: tylko lokalnie | `POST /api/auth/mobile/logout` |
| Zmiana hasła | `POST /api/auth/change-password` | to samo, z `refreshToken` |
| Zapomniane hasło | `POST /api/auth/forgot-password`, potem `POST /api/auth/reset-password` na stronie z linku | `POST /api/auth/forgot-password`; link otwiera stronę PWA |
| Zmiana e-maila | `POST /api/auth/change-email`, potem `POST /api/auth/confirm-email` na stronie z linku | `POST /api/auth/change-email`; link otwiera stronę PWA |
| Edycja profilu | `PATCH /api/auth/me` | to samo |
| Eksport danych | `GET /api/auth/export` | brak |
| Usunięcie konta | `DELETE /api/auth/account` | to samo |

`GET /api/users/{id}` istnieje, ale żaden klient go nie woła: właściciel albo administrator
może odczytać użytkownika bez skrótu hasła; każdy inny dostaje `403` „Brak uprawnień do danych
tego użytkownika”.

## Reguły

Każda odpowiedź to `{ success, data }` albo `{ success: false, error }`. Treść niezgodna ze
schematem daje `400` z `error` „Nieprawidłowe dane” i komunikatami pól w `details`.

### Rejestracja i logowanie

- Pola: `email` (poprawny adres, najwyżej 254 znaki, zapisywany małymi literami), `password`
  (co najmniej 8 znaków: „Hasło musi mieć co najmniej 8 znaków”, w tym litera i cyfra: „Hasło musi zawierać literę i cyfrę” (#344; ta sama reguła przy resecie i zmianie, logowanie nadal przyjmuje stare hasła); najwyżej 72 bajty, bo bcrypt więcej
  nie czyta: „Hasło jest za długie (maksymalnie 72 bajty)”), `firstName` (co
  najmniej 2 znaki), opcjonalne `lastName` (puste albo co najmniej 2 znaki, bez niego zapisany
  jest pusty tekst), `phone` i `termsVersion` (zapisywane z `termsAcceptedAt`).
  Aplikacja może dodać `deviceId` i `deviceName`.
- E-mail, który ma konto, niezależnie od wielkości liter: `409` „Użytkownik z tym emailem już
  istnieje”.
- Konto zablokowane w panelu admina (ADR 110), po dobrym haśle: `403` „Konto jest zablokowane i
  czeka na usunięcie. Jeśli to pomyłka, napisz do nas.”; otwarte sesje dostają `401`.
- Złe hasło albo nieznany e-mail: `401` „Nieprawidłowy email lub hasło”, ten sam komunikat i
  ten sam koszt bcrypt w obu przypadkach.
- PWA dostaje `token` (JWT, 90 dni). Aplikacja dostaje `accessToken` (ten sam format JWT, 1
  godzina, `accessTokenExpiresIn` 3600), `refreshToken` (43 losowe znaki) i
  `refreshTokenExpiresAt` (teraz + 180 dni).

### Sesje

- Każda trasa z uwierzytelnieniem sprawdza JWT, a potem konto: musi istnieć, a wersja tokenu
  musi równać się `tokenVersion` konta. Brak tokenu: `401` „Brak tokenu autoryzacji”; zepsuty
  albo wygasły token: `401` „Nieprawidłowy lub wygasły token”; usunięte konto albo starsza
  wersja (po zmianie lub resecie hasła): `401` „Sesja wygasła. Zaloguj się ponownie.”. Awaria
  bazy przy sprawdzaniu to `503`, nigdy `401`.
- `POST /api/auth/renew` zwraca świeży `token` na 90 dni dla ważnej sesji. PWA woła go najwyżej
  raz na dobę i tylko online.
- `POST /api/auth/mobile/refresh` z `refreshToken` zwraca nową parę. Poprzedni token zostaje
  ważny, dopóki jego następca nie zostanie raz użyty (zgubioną odpowiedź można powtórzyć);
  ponowne użycie zastępuje nieużytego następcę. Token starszy niż poprzedni unieważnia wszystkie
  tokeny tego logowania (rodzinę). Nieznany, wygasły, unieważniony albo konta już nie ma: `401`
  „Nieprawidłowy lub wygasły token odświeżania”. Inne logowania tego samego konta pozostają
  nietknięte. Trasa nie ma limitu prób.
- `POST /api/auth/mobile/logout` unieważnia rodzinę podanego tokenu i odpowiada `200` z
  `data: null`, także dla nieznanego tokenu. Wydany już token dostępu działa do wygaśnięcia
  (najwyżej 1 godzina).

### Hasło

- Zmiana: `currentPassword` i `newPassword` (reguły z rejestracji). Złe obecne hasło to `403`
  „Nieprawidłowe hasło” (`403`, nie `401`, żeby klient nie wylogował). Po sukcesie zmieniają
  się hasło i `tokenVersion`, każdy token odświeżania konta zostaje unieważniony, a odpowiedź to
  nowy `token`: 90 dni dla PWA; gdy aplikacja wyśle swój `refreshToken`, jej własne logowanie
  (rodzina) zostaje, a token trwa 1 godzinę. Idzie mail „GymGate: hasło zostało zmienione”.
- Zapomniane: `POST /api/auth/forgot-password` odpowiada `200` z `data: null` niezależnie od
  tego, czy adres ma konto. Dla konta wysyła link ważny 60 minut; nowa prośba zastępuje
  poprzedni link. Najwyżej 3 prośby na godzinę na adres, potem `429`.
- Reset: `token` (od 20 do 200 znaków) i `password`. Token nieznany, użyty albo wygasły to `400`
  „Link jest nieprawidłowy lub wygasł”. Po sukcesie wylogowuje każdą sesję konta, PWA i
  aplikacji, i wysyła ten sam mail co zmiana.

### Adres e-mail

- Prośba: `password` i `newEmail`. Złe hasło: `403` „Nieprawidłowe hasło”; obecny adres (bez
  względu na wielkość liter): `400` „To jest Twój obecny adres e-mail”; adres z kontem: `409`
  „Użytkownik z tym emailem już istnieje”. Po sukcesie nic się jeszcze nie zmienia: link ważny
  24 godziny idzie na nowy adres; nowa prośba zastępuje poprzedni link.
- Potwierdzenie: `POST /api/auth/confirm-email` z `token`, bez sesji. Nieznany, użyty albo
  wygasły: `400` „Link jest nieprawidłowy lub wygasł”; adres zajęty w międzyczasie: `409`
  „Użytkownik z tym emailem już istnieje”. Po sukcesie odpowiedź to `{ email }`, stary adres
  dostaje powiadomienie z linkiem do resetu hasła, a każda sesja pozostaje ważna.

### Profil i eksport danych

- `PATCH /api/auth/me` z dowolnym z pól `firstName`, `lastName` (przycięte, co najmniej 2 znaki:
  „Imię musi mieć minimum 2 znaki”, „Nazwisko musi mieć minimum 2 znaki”; puste `lastName` je czyści) i `phone` (`null`
  albo pusty tekst go czyści) i `defaultGymId` (siłownia widoczna dla użytkownika, inaczej
  `404 Nie znaleziono siłowni`; `null` ją czyści) i `activePlanKey` (aktywny plan, `programId` planu z dniami
  albo id planu, 1–64 znaki; `null` go czyści, ADR 067; apka wysyła to jako operację sync
  `profile.setActivePlan`) i `weeklyGoals` (`[{ week, goal }]`, tygodnie
  rosnąco, cel 1–7, scalane z zapisanymi celami po tygodniach, ADR 026) i `bodyWeight`
  (`{ date, kg }`, kg 20–400 co 0,1, „Waga od 20 kg” / „Waga do 400 kg” / „Waga z dokładnością do 0,1 kg”,
  `kg: null` usuwa ten dzień; scalane z `bodyWeights` po dniach, ADR 038; apka wysyła to jako operację sync
  `profile.setBodyWeight`, także offline) i `exerciseTimed` (`{ exerciseId, timed }`, czy użytkownik mierzy to
  ćwiczenie czasem, czy powtórzeniami; scalane z `timedExercises`, ADR 128; apka wysyła to jako operację sync
  `profile.setExerciseTimed`) i `hintSettings` (zmienione ustawienia podpowiedzi ciężaru, scalane z zapisanymi,
  ADR 149; apka wysyła to jako operację sync `profile.setHintSettings`) i `trainingSettings` (tak samo ustawienia treningu,
  ADR 173, operacja sync `profile.setTrainingSettings`) zwraca użytkownika bez skrótu hasła.
  Aplikacja woła go tylko online i zapisuje odpowiedź w swoim lokalnym profilu. PWA ponawia wysyłkę zmienionych ustawień,
  które nie doszły, gdy wróci połączenie i gdy znów się ją otworzy. Podgląd osoby przez admina (ADR 110) bierze ustawienia
  podpowiedzi i treningu z `GET /api/auth/me` i żadnych nie wysyła.
- `GET /api/auth/export` zwraca jeden dokument JSON: `exportedAt`, profil, własne ćwiczenia,
  własne siłownie i maszyny, treningi z pozycjami i seriami, własne plany, ulubione, statystyki i oczekujące notatki. Bez
  skrótu hasła. PWA zapisuje go jako plik.

### Usunięcie konta

- `DELETE /api/auth/account` z `password`. Bez hasła: `400`; złe hasło: `403` „Nieprawidłowe
  hasło”, sesja zostaje; właściciel wbudowanego katalogu: `403` „Tego konta nie można usunąć”.
  Po sukcesie konto i wszystko, co do niego należy, znika jednym poleceniem (kaskady kluczy
  obcych), idzie mail „GymGate: konto zostało usunięte”, a każdy token konta odpowiada od tej
  chwili `401`. Globalne ćwiczenia i wbudowane plany zostają.

### Limity prób

- `authRateLimiter`: 10 żądań na 15 minut na adres klienta, potem `429` „Zbyt wiele prób.
  Spróbuj ponownie później.”. To jedna pula wspólna dla każdej trasy, która go ma: rejestracja
  i logowanie w obu klientach, usunięcie konta, zapomniane i reset hasła, potwierdzenie e-maila,
  zmiana hasła, zmiana e-maila i eksport.
- `emailRateLimiter`: 3 prośby o reset hasła na godzinę na adres e-mail, bez względu na adres
  klienta, z tym samym komunikatem.
- Api ufa jednemu przeskokowi proxy: adres klienta to ostatni wpis `X-Forwarded-For`.

## Skutki uboczne

- **Maile** (`common/mailer.ts`), wysyłane w tle, więc awaria maila nigdy nie zmienia
  odpowiedzi: powitanie (rejestracja w dowolnym kliencie), link do resetu, hasło zmienione
  (zmiana i reset), link potwierdzający na nowy adres z powiadomieniem na stary, e-mail zmieniony (na stary adres), konto
  usunięte. Bez `RESEND_API_KEY` (stack e2e) mail trafia do logu api.
- **Log synchronizacji:** każdą zmianę wiersza `users` (profil, potwierdzony e-mail, hasło)
  zapisuje wyzwalacz `gg_sync_users`; aplikacja dostaje profil przez `GET /api/sync/pull`
  (proces [sync](../sync/process.md)).
- **Tokeny odświeżania** wygasłe albo unieważnione ponad 30 dni temu są usuwane przy starcie i
  raz na dobę (`purgeExpiredRefreshTokens`).

## Czego testy e2e nie pokrywają

- **Otwarcia linku z maila** (`gg:external = "smtp"`): `password.reset` z `gw.reset_link` oraz
  `email.confirm` z `gw.email_link`. Stack e2e nie wysyła maili i żadna trasa tylko dla testów
  nie czyta tokenu (ADR [010](../../adr/010-business-processes-bpmn-and-postman.md)), więc
  udany reset i udane potwierdzenie nie są uruchamiane; ich odmowa złym linkiem jest.
- **Wygasania na prawdziwym zegarze:** limity 90 dni, 1 godziny, 180 dni, 60 minut i 24 godzin są
  sprawdzane jako wartości w odpowiedziach (czas życia tokenu, data wygaśnięcia), bez czekania.
- **Własnego zachowania klientów:** lokalne wylogowanie PWA, jej ograniczenie odnowienia do raz
  na dobę i pojedyncze odświeżanie w aplikacji to kod klientów, pokryty ich testami
  jednostkowymi.
- **Właściciela wbudowanego katalogu:** seed zapisuje jego hasło bez haszowania, więc nikt nie
  zaloguje się na to konto i jego `403` jest nieosiągalne przez API.

## Otwarte pytania

Znalezione przy opisie tego procesu; nierozstrzygnięte, jeszcze nie w `docs/open-questions.md`:

- Wspólna pula `authRateLimiter` sprawia, że użytkownik, który kilka razy wyeksportuje dane albo
  zmieni ustawienia, może potem na 15 minut dostać odmowę logowania z tego samego adresu.
  Zamierzone?
- Rejestracja odpowiada `409` dla znanego e-maila, a zapomniane hasło ukrywa, czy konto istnieje.
  Czy wyliczanie kont przez rejestrację jest akceptowane?
- Rejestracja nie przycina `firstName` (dwie spacje przechodzą), a edycja profilu tak.
- Wylogowanie w PWA i w aplikacji zostawia ważny wydany JWT (90 dni dla PWA, do 1 godziny dla
  aplikacji).

## ADR-y

[006](../../adr/006-two-clients-one-backend.md) (dwa klienty, jeden backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (ten folder).
