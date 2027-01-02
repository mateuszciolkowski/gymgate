# Admin API

Admin panel (ADR 107, 108, 110, 122, 123, 140). Base path `/api/admin`, every endpoint needs `Authorization: Bearer <token>` of an account with `isAdmin`; the role is read from the database on every request. Anyone else gets 403.

| Endpoint | Answer |
|---|---|
| `GET /users?q=` | `{ users: [{ userId, firstName, lastName, email, isAdmin, lastWorkoutAt, workoutCount, activePlanName, deletionRequestedAt }], more }`; the most recently active first, at most 200. Every word of `q` has to be in the first name, last name or e-mail |
| `GET /users/:userId` | `{ user, plans[], activePlanKey, exercises[], changedByClient, workouts[] }`; `exercises` are the person's own, `changedByClient` maps a plan key to when they changed it after the last send; completed workouts only, never notes, gyms, body weight or phone. Writes an `OPENED` entry first, unless this admin has an entry about this person from the last 10 minutes. 404: no such account |
| `POST /users/:userId/plans/publish` | Body and answer as in the coach's publish (`coach/API.md`): the whole plan at once, `base` guards against changes made meanwhile (409). 400: nothing changed, name taken, an exercise this person does not have. 404: no such plan or account |
| `POST /users/:userId/active-plan` | `{ planKey }` in and out. 404: not a plan of this person |
| `DELETE /users/:userId/plans/:planKey` | `null`. 409: the active plan. Workouts stay |
| `GET /users/:userId/settings` | `{ hintSettings, trainingSettings, weeklyGoals, timedExercises, gym }`, never the body weight (ADR 175). Writes `OPENED` like `GET /users/:userId`. 404: no such account |
| `PATCH /users/:userId/settings` | Body and answer as in the coach's settings (`coach/API.md`); `bodyWeight` is 403. The person gets no message (ADR 174); entry `SETTINGS_CHANGED`, one for changes within 10 minutes |
| `POST /users/:userId/view` | `null`. Allows `X-View-As: <userId>` for an hour and writes `VIEWED` |
| `PATCH /users/:userId/account` | `{ firstName, lastName, password }`; `password` is the admin's own, wrong: 403 |
| `POST /users/:userId/email` | `{ newEmail, password }`; mails the confirmation link to the new address. 400: the current address. 409: taken |
| `POST /users/:userId/password-link` | Mails the person the usual password reset link |
| `POST /users/:userId/logout` | Ends every session of the person |
| `POST /users/:userId/deletion` | `{ email, password }`; blocks the account, ends its sessions, mails the person. 409: already blocked |
| `DELETE /users/:userId/deletion` | Restores a blocked account |
| `DELETE /users/:userId` | `{ email, password }`; erases the account for good. 409: earlier than 14 days after blocking |
| `GET /exercises` | `{ exercises: [...] }`: every exercise with all its fields and `photos`, plus `author` `{ userId, name }` (`null` = shared) `workoutCount` and `planCount`; newest first |
| `PATCH /exercises/:id` | Body as in `PATCH /api/exercises/:id`, any exercise |
| `POST /exercises/:id/share` | Makes a person's exercise shared: the same id, no owner. 409: already shared |
| `POST /exercises/:id/merge` | `{ intoId }`: workouts, statistics, notes, photos and plans of `:id` move to `intoId` and `:id` is deleted; answers the exercise that stays. 400: the same exercise, or `intoId` is a private exercise of another person. Entry `EXERCISE_MERGED` with both names |
| `PUT /exercises/:id/photos/:stage` | `{ image }`, JPEG in base64, at most 500 000 characters; `stage` is `START`, `MIDDLE` or `END`. Replaces the photo of that stage under a new address |
| `DELETE /exercises/:id/photos/:stage` | Removes the photo of that stage |
| `GET /machines` | `{ shared, offered }` (ADR 167): ready machines `[{ id, name, brand, station, thumb, gym, users }]` and people's machines at shared gyms that are not ready ones yet `[{ id, name, brand, station, thumb, createdAt, gym, itemCount }]`, at most 200, without telling whose they are; also those picked from a ready one of another gym (ADR 169) |
| `GET /machines/:id/photo`, `GET /shared-machines/:id/photo` | `{ image }`, `null` without a photo |
| `POST /machines/:id/share` | `{ name, brand? }`; makes a copy everybody can pick and answers it. 409: shared already, only for a private exercise, or it does not say what it is for. Entry `MACHINE_SHARED` |
| `PUT /shared-machines/:id/photo` | `{ image, thumb }` as in `gym-machine/API.md`; the photo also for everybody who has the machine and no photo of their own (ADR 168) |
| `PATCH /shared-machines/:id` | `{ name, brand? }`, an empty `brand` clears it, one not sent stays; people who have it keep the name they have |
| `DELETE /shared-machines/:id` | Takes it off the list and its photo away from those who picked it; their machines stay |
| `GET /activity?q=&kind=&client=&from=&to=&after=` | `{ entries: [{ id, action, client, details, at, userId, userName }], next }`: what people do in both clients (ADR 140), the newest first, 200 a page; `next` goes back as `after`, `null` = no older ones. `q` finds the person as in `GET /users`, `kind` is `visit`, `workout`, `plan`, `exercise`, `gym`, `account` or `other`, `client` is `PWA` or `APP`, `from` and `to` are ISO times. Kept for 90 days |
| `GET /feedback?state=&page=` | `{ reports: [{ number, type, message, client, appVersion, status, createdAt, url }], next }` (ADR 176): reports from GitHub, `state` is `open` (default) or `closed`, the newest first, 50 a page; `next` is the next `page` or `null`. `client` is `pwa`, `app` or `null`. 502: GitHub refused or did not answer. 503: no `GITHUB_FEEDBACK_TOKEN` |
| `PATCH /feedback/:number` | `{ status?, message? }`, at least one: `status` is `OPEN`, `DONE` or `REJECTED`, `message` (3–10000 characters) replaces the description and the title made from it; answers the report. 404: no such issue, or one without the label `feedback` |
| `GET /log` | `{ entries: [{ id, action, planName, exerciseName, machineName, settings, createdAt, adminName, subjectName }] }`, the newest 200; a name is `null` after the account is deleted. Entries older than a year are dropped |

Each change of a plan leaves the person a notice signed "Administrator GymGate" (`GET /api/coach/me`) and an entry `PLAN_CREATED`, `PLAN_UPDATED`, `PLAN_ACTIVATED` or `PLAN_DELETED` with the plan before and after, in the same transaction.

Account changes answer `null` and write `ACCOUNT_RENAMED`, `ACCOUNT_EMAIL_LINK`, `ACCOUNT_PASSWORD_LINK`, `ACCOUNT_LOGGED_OUT`, `ACCOUNT_DELETION_REQUESTED`, `ACCOUNT_DELETION_CANCELLED` or `ACCOUNT_DELETED`. The account of an admin or of the built-in catalogue's owner: 403.

The four exercise changes answer the exercise as in the list. When it belongs to a person they write `EXERCISE_UPDATED`, `EXERCISE_PHOTO` or `EXERCISE_SHARED` with the exercise's name. The image is stored in `exercise_photo_files` and served without a login at `/uploads/exercise-photos/<name>`, like the files of the repository.

`X-View-As: <userId>` on a `GET` of `/api/auth/me`, `/api/exercises`, `/api/workouts`, `/api/plans`, `/api/gyms` or `/api/gym-machines` answers as that person would see it, with phone, body weight, notes and machine photos as `null`. Any other method or address, a caller who is not an admin, or no `VIEWED` entry from the last hour: 403.
