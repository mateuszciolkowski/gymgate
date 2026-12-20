# Gym Machine Endpoints

All need a Bearer token. A machine is a named variant of equipment at one gym (e.g. "Brama wąska") and belongs to one user (#304).

GymMachine: `{ id, userId, gymId, name, createdAt, updatedAt }`.

- `GET /api/gym-machines` -> the user's own machines.
- `POST /api/gym-machines` `{ id?, gymId, name }` -> `201`. `name` is 1-40 characters. `id` is an optional client UUID: a repeated create returns the same machine; an id owned by someone else answers `403`. A gym the user cannot see answers `404`.
- `PATCH /api/gym-machines/:id` `{ name? }` -> the updated machine.
- `DELETE /api/gym-machines/:id` -> `204`. Workout items that used it keep existing and lose `gymMachineId`.

Another user's machine answers `404`. Deleting the gym deletes its machines.
