# Share Endpoints

A link to a finished workout that opens without an account (#661, ADR 156). Online only, it is not part of sync.

With a Bearer token, for the owner of the workout (somebody else's or a missing workout answers `404`):

- `GET /api/shares/workouts/:workoutId` -> `{ token }`, or `data: null` without a link.
- `POST /api/shares/workouts/:workoutId` -> `{ token }`; the same one when the link is already there. A workout that is not finished answers `400`.
- `DELETE /api/shares/workouts/:workoutId` -> `data: null`; the link stops working at once, and a later one has another token.

Public, at most 60 requests a minute from one address, never cached:

- `GET /api/shares/:token` -> `{ firstName, name, date, durationSeconds, exercises: [{ name, record, sets: [{ weight, repetitions, durationSeconds, warmUp }] }] }`. `date` is the day in Poland, without the hour. No last name, gym, notes, body weight or ids. A link that is switched off, of a workout in progress again, or of an account marked for deletion answers `404`.

The page is `<web app>/trening/<token>`. The account export holds the token of each workout as `share`.
