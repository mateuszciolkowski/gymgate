# Gym Machine Endpoints

All need a Bearer token. A machine is a named variant of equipment at one gym (e.g. "Brama wąska") and belongs to one user (#304).

GymMachine: `{ id, userId, gymId, name, ordinary, station, exerciseIds, thumb, brand, sharedId, createdAt, updatedAt }`.

- `ordinary`: the row names the machine of the workout items without `gymMachineId` (ADR 165). An item that asks for such a row is stored without a machine.
- `station`: the equipment, as the clients count it (`myMachines.ts`), up to 60 characters or null.
- `exerciseIds`: up to 100 exercises the user picked; empty = every exercise of the station.
- `thumb`: small photo, JPEG in base64, or null.
- `brand`: who made it, at most 40 characters, or null (ADR 169).
- `sharedId`: the ready machine it was picked from or was made into (ADR 167), or null.

Endpoints:

- `GET /api/gym-machines` -> the user's own machines without the ordinary ones, which older clients would show as a second machine. `?ordinary=1` -> all of them.
- `GET /api/gym-machines/shared?gymId=` -> ready machines everybody can pick: `[{ id, gymId, name, brand, station, exerciseIds, thumb, users }]`, at most 100, those used by most people first. Those of the gym and of gyms whose name begins with the same word; the client keeps the ones of one chain (`sameChain`). With `&brand=` (and `&station=`) instead: that maker's ready machines of any public gym, at most 20 (ADR 169).
- `POST /api/gym-machines` `{ id?, gymId, name, ordinary?, station?, exerciseIds?, brand?, sharedId? }` -> `201`. `name` is 1-40 characters. `id` is an optional client UUID: a repeated create returns the same machine; an id owned by someone else answers `403`. A gym the user cannot see answers `404`.
- `PATCH /api/gym-machines/:id` `{ name?, station?, exerciseIds?, brand?, sharedId? }` -> the updated machine. `sharedId` here and in the create gives the machine the photo of that ready one, never in place of the user's own; an id that is gone is ignored.
- `DELETE /api/gym-machines/:id` -> `204`. Workout items that used it keep existing and lose `gymMachineId`; the photo is deleted.
- `GET /api/gym-machines/:id/photo` -> `{ image, updatedAt }` or `null`; without an own photo, that of the ready machine.
- `PUT /api/gym-machines/:id/photo` `{ image, thumb }` -> the machine with the new `thumb`. Both are JPEG in base64: at most 500 000 and 24 000 characters; at most 200 photos per user.
- `DELETE /api/gym-machines/:id/photo` -> the machine without `thumb`.

Another user's machine answers `404`. Deleting the gym deletes its machines.
