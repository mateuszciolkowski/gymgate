# Admin API

Admin panel (ADR 107, 108). Base path `/api/admin`, every endpoint needs `Authorization: Bearer <token>` of an account with `isAdmin`; the role is read from the database on every request. Anyone else gets 403.

| Endpoint | Answer |
|---|---|
| `GET /users?q=` | `{ users: [{ userId, firstName, lastName, email, isAdmin, lastWorkoutAt, workoutCount, activePlanName }], more }`; the most recently active first, at most 200. Every word of `q` has to be in the first name, last name or e-mail |
| `GET /users/:userId` | `{ user, plans[], activePlanKey, exercises[], changedByClient, workouts[] }`; `exercises` are the person's own, `changedByClient` maps a plan key to when they changed it after the last send; completed workouts only, never notes, gyms, body weight or phone. Writes an `OPENED` entry first, unless this admin has an entry about this person from the last 10 minutes. 404: no such account |
| `POST /users/:userId/plans/publish` | Body and answer as in the coach's publish (`coach/API.md`): the whole plan at once, `base` guards against changes made meanwhile (409). 400: nothing changed, name taken, an exercise this person does not have. 404: no such plan or account |
| `POST /users/:userId/active-plan` | `{ planKey }` in and out. 404: not a plan of this person |
| `DELETE /users/:userId/plans/:planKey` | `null`. 409: the active plan. Workouts stay |
| `GET /log` | `{ entries: [{ id, action, planName, createdAt, adminName, subjectName }] }`, the newest 200; a name is `null` after the account is deleted. Entries older than a year are dropped |

Each change leaves the person a notice signed "Administrator GymGate" (`GET /api/coach/me`) and an entry `PLAN_CREATED`, `PLAN_UPDATED`, `PLAN_ACTIVATED` or `PLAN_DELETED` with the plan before and after, in the same transaction.
