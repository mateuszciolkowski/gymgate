# Auth module

All responses use `{ success, data }` / `{ success: false, error }`. Error messages are Polish.

## PWA endpoints

- `POST /api/auth/register` `{ email, password (min 8, a letter and a digit), firstName (min 2), lastName? (empty or min 2, stored as `""` when missing, #171), phone?, termsVersion? }` -> `201 { user, token }` (JWT, 90 days, renewable). `409` when the e-mail exists (compared case-insensitively; stored lower-case). `termsVersion` records the accepted terms (`user.termsVersion`, `user.termsAcceptedAt`). Password: min 8 characters with at least one letter and one digit (the same rule for reset-password and change-password; login and account deletion accept existing passwords), max 72 bytes. Wrong password: `400` with `Hasło musi mieć co najmniej 8 znaków` or `Hasło musi zawierać literę i cyfrę`.
- `POST /api/auth/login` `{ email, password }` -> `{ user, token }`. `401 "Nieprawidłowy email lub hasło"`.
- `GET /api/auth/me` (Bearer) -> user without password.
- `POST /api/auth/renew` (Bearer) -> `{ token }`: a fresh 90-day token for a still-valid session. The PWA calls it when online so an active user is never logged out by expiry.

Login matches the e-mail case-insensitively (exact match first).

Rate limit on register/login (and the mobile variants below): 10 attempts / 15 min / IP (`429`). The counters are stored in Postgres (`rate_limit_hits`), so the limits hold across all serverless instances (#344); if the database is unreachable the limiter lets the request through.

## Mobile sessions

Same credentials validation and messages as the PWA endpoints; optional `deviceId` (max 128, default `unknown`) and `deviceName` (max 100).

- `POST /api/auth/mobile/register`, `POST /api/auth/mobile/login` -> `201` / `200`:

```json
{ "success": true, "data": {
  "user": { "id": "...", "email": "...", "firstName": "...", "lastName": "...", "phone": null, "isAdmin": false, "activeWorkoutId": null, "updatedAt": "..." },
  "accessToken": "<JWT, same payload/format as the PWA token, valid 1 h>",
  "accessTokenExpiresIn": 3600,
  "refreshToken": "<random 43-char base64url string>",
  "refreshTokenExpiresAt": "2027-05-14T10:00:00.000Z"
} }
```

- `POST /api/auth/mobile/refresh` `{ refreshToken }` -> `200` same shape as above with a NEW `accessToken` and a NEW `refreshToken` (expiry slides to now + 180 days). `401 "Nieprawidłowy lub wygasły token odświeżania"` for unknown / expired / revoked tokens or a deleted user. `400` without a token. Not rate limited.
- `POST /api/auth/mobile/logout` `{ refreshToken }` -> `200 { success: true, data: null }`; revokes the whole token family of that login. Idempotent (unknown token is `200`).

Refresh token storage: only the SHA-256 hash is kept (`refresh_tokens`). Tokens of one login form a family (`familyId`). Rotation tolerates a lost response: the previous token stays valid until its successor has been presented for the first time (retrying the old token issues another successor). Presenting a token whose successor was already used (i.e. anything older than the previous token) revokes the whole family (all `refreshToken`s of that login; other devices are unaffected). The access token is a normal JWT.

## DELETE /api/auth/account

Auth: Bearer. Body `{ password }` (`400` without it). Deletes the user and all their data in one statement (FK cascades): private exercises, workouts with items and sets, stats, pending notes, plans (including public ones; other users' favorites of them disappear with the plan and their workouts lose `workoutPlanId`), favorites, sync operations, refresh tokens. Global exercises and built-in plans stay.

Responses: `200 { success: true, data: null }`; `403 "Nieprawidłowe hasło"` (403, not 401, so clients do not treat it as an expired session); `403 "Tego konta nie można usunąć"` for the legacy global-catalogue owner (id `"1"`); `401` for a missing/invalid token or an already deleted user; `429` shares the login rate limit. An access token issued before deletion is rejected with `401` on every authenticated call (see "Session validity").

## Session validity (all authenticated endpoints)

`authMiddleware` verifies the JWT and then checks it against the account: the user must exist and the token's `tv` claim must equal `users.tokenVersion` (tokens issued before the claim existed count as `0`). Otherwise `401 "Sesja wygasła. Zaloguj się ponownie."`. `isAdmin` is read from the account, not from the token. A database failure during the check answers `503`, never `401`, so a server problem does not log users out.

`tokenVersion` is bumped by a password change or reset. That ends every PWA session and, together with the revoked refresh tokens, every app session (the app's next refresh gets `401`).

## Account self-service (both clients)

Links in e-mails open pages hosted by the PWA: `{APP_URL}/reset-password?token=...` and `{APP_URL}/confirm-email?token=...`. Tokens are random, single use, stored only as a SHA-256 hash (`auth_tokens`); a new request invalidates the previous token of the same kind. Mail goes through Resend (`RESEND_API_KEY`, `MAIL_FROM`).

E-mails sent (each as plain text plus a branded HTML part, `renderMailHtml` in `common/mailer.ts`; the logo is loaded from `https://gymgate.vercel.app/mail-logo.png`):

| When | To | Subject |
|---|---|---|
| Registration (PWA and app) | the new account | Witaj w GymGate |
| `forgot-password` | the account | GymGate: reset hasła |
| `reset-password` and `change-password` | the account | GymGate: hasło zostało zmienione |
| `change-email` | the NEW address | GymGate: potwierdź nowy adres e-mail |
| `confirm-email` | the OLD address | GymGate: adres e-mail konta został zmieniony |
| `DELETE /api/auth/account` | the deleted address | GymGate: konto zostało usunięte |

Sending happens in the background: a mail failure never changes the HTTP answer.

- `POST /api/auth/forgot-password` `{ email }` -> always `200 { data: null }`, whether or not the address has an account. Mails a reset link valid 60 minutes. Limits: login limit per IP plus 3 per hour per address.
- `POST /api/auth/reset-password` `{ token, password }` -> `200`; `400 "Link jest nieprawidłowy lub wygasł"`. Sets the password, logs out every session and cancels a pending e-mail change.
- `POST /api/auth/change-password` (Bearer) `{ currentPassword, newPassword, refreshToken? }` -> `200 { token }`; `403 "Nieprawidłowe hasło"`. Logs out every OTHER session and cancels a pending e-mail change. The returned token replaces the caller's: 90 days for the PWA; when the app sends its `refreshToken`, that login's refresh tokens stay valid and the returned token is a 1-hour access token.
- `POST /api/auth/change-email` (Bearer) `{ password, newEmail }` -> `200`; `403` wrong password, `409` address taken, `400` same as the current one. Mails a confirmation link (24 h) to the NEW address; nothing changes until it is opened. The old address is told at once.
- `POST /api/auth/confirm-email` `{ token }` -> `200 { email }`; `400` bad or expired link, `409` address taken meanwhile. The old address gets a notice. Sessions stay valid.
- `PATCH /api/auth/me` (Bearer) `{ firstName?, lastName?, phone?, defaultGymId?, activePlanKey?, weeklyGoals?, bodyWeight?, exerciseTimed?, hintSettings?, trainingSettings? }` (`trainingSettings` = only the changed training settings (`reserve`, `warmUp`, `plates`, `restEnabled`, `weightTracking` booleans, `restSeconds` 60/90/120/180, `weightStep` 1/2.5/5, `statsUnit` `kg`/`lb`), merged key by key, ADR 173; `hintSettings` = only the changed settings of the weight hints, merged into the stored ones, ADR 149; `bodyWeight` = `{ date: "YYYY-MM-DD", kg }`, one day of the body weight log, kg 20–400 in 0.1 steps, `kg: null` removes that day; the server merges it into `bodyWeights`, ADR 038; `exerciseTimed` = `{ exerciseId, timed }`, one exercise the user measures in time (`true`) or in repetitions (`false`); the server merges it into `timedExercises`, ADR 128; `weeklyGoals` = `[{ week, goal }]`, weeks ascending, goal 1-7; the server merges it by week: the last entry wins for its week, every other week keeps the stored goal, ADR 026; `phone: null` or `""` clears it; `lastName: ""` clears it; `defaultGymId: null` clears the default gym, one the user cannot see answers `404`; `activePlanKey` = the active plan, a plan with days' `programId` or a plan id, 1–64 characters, `null` clears it, ADR 067) -> the updated user. The change reaches the app through sync pull (`profile`).
- `GET /api/auth/export` (Bearer) -> one JSON document with everything the account owns: profile, own exercises, own gyms and machines, workouts with items and sets, own plans, favourites, stats, pending notes, messages from the coach and coaching links (no invitation codes). No password hash.
