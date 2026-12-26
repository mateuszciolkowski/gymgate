# Admin API

Admin panel (ADR 107), read only. Base path `/api/admin`, every endpoint needs `Authorization: Bearer <token>` of an account with `isAdmin`; the role is read from the database on every request. Anyone else gets 403.

| Endpoint | Answer |
|---|---|
| `GET /users?q=` | `{ users: [{ userId, firstName, lastName, email, isAdmin, lastWorkoutAt, workoutCount, activePlanName }], more }`; the most recently active first, at most 200. Every word of `q` has to be in the first name, last name or e-mail |
| `GET /users/:userId` | `{ user, plans[], activePlanKey, workouts[] }`; completed workouts only, never notes, gyms, body weight or phone. Writes an `OPENED` entry first. 404: no such account |
| `GET /log` | `{ entries: [{ id, action, createdAt, adminName, subjectName }] }`, the newest 200; a name is `null` after the account is deleted. Entries older than a year are dropped |
