# Gym Endpoints

All need a Bearer token. A gym is visible to everyone (`creatorUserId: null`) or only to its author (ADR 018).

Gym: `{ id, name, street, city, latitude, longitude, creatorUserId, createdAt, updatedAt }`; `street`, `city` and the coordinates can be null.

- `GET /api/gyms` -> all gyms the user can see, without paging (about 1600).
- `POST /api/gyms` `{ id?, name, street?, city?, isGlobal? }` -> `201`. `id` is an optional client UUID: a repeated create returns the same gym. `isGlobal` needs an admin (`403`).
- `PATCH /api/gyms/:id` `{ name?, street?, city? }` -> the updated gym.
- `DELETE /api/gyms/:id` -> `204`. Workouts keep their `gymName` and lose `gymId`. A shared gym that other people use (workouts, machines, photos, default gym) answers `409`.

A gym the user cannot see answers `404`; a global gym changed by a non-admin answers `403`.
