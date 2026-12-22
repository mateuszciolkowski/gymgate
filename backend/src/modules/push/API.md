# Push API

Phone notifications about a coach's change (ADR 075). Base path `/api/push`, every endpoint needs `Authorization: Bearer <token>`.

| Endpoint | Answer |
|---|---|
| `GET /key` | `{ publicKey }`: the VAPID public key (base64url), or null when the server has no `VAPID_PRIVATE_KEY` |
| `POST /devices` `{ address }` | 204; this browser's address now belongs to the caller. 400: not an https address of a known push service |
| `POST /devices/remove` `{ address }` | 204, also for an unknown address or somebody else's (which stays) |

After a coach's publish, active-plan change or plan deletion the server sends an empty signal to every address of the
trainee, without waiting for it. An address answered with 404 or 410 is deleted.

`npm run vapid-key` prints a new private key. Set it as `VAPID_PRIVATE_KEY` on the server. Servers that share a
database (dev and prod) need the same key. Changing it later turns
notifications off for everybody until they switch them on again.
