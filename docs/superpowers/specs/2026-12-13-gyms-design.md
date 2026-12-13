# Gyms: list for Poland, search and link to a workout — design

Date: 2026-12-13 · Issue: #249 (part of #126) · Size: project (migration, sync, both clients)

## Intent

A workout is linked to a concrete gym instead of free text. Later the link will tell apart the same machine in different gyms (#126, #224). Choosing a gym must be quick: type part of a name or address and pick a suggestion, also without a signal.

## Goals, non-goals, anti-goals

- Goal: pick a gym by name, street or city, with suggestions, offline, in the PWA and the app.
- Goal: a default gym that a new workout gets by itself and that can be changed at the start or later.
- Goal: add a missing gym by hand.
- Non-goal: map and "W pobliżu" (#250), machines, ratios and records per gym (#126, #224), countries other than Poland.
- Anti-goal: one user's private gym becoming visible to others.
- Anti-goal: old workouts or installed app builds changing behaviour.

## Decided by the owner

- The list covers Poland, is downloaded once from the internet and filtered.
- A gym added by hand is visible only to its author. An admin can also add gyms visible to everyone.
- The workout is only linked for now; machines come later.
- The list lives in our database (approach A).
- From #126: default gym, changeable at the start; old workouts stay without a gym.

## Approaches

1. **Chosen: A, table in the database, delivered by the existing sync.** One source with stable ids; admin additions reach everyone without a release. Costs a migration and sync work.
2. B, a file shipped with both clients. Less server work, but two sources (file + own gyms) and a release for every correction.

## Data

Trial download from OpenStreetMap on 2026-12-13 (`leisure=fitness_centre`): 1960 named places, about 1690 after a trial filter, under 50 KB gzipped. Only about a third have a full address; all have coordinates.

- A one-off script downloads, filters, removes duplicates (same name within about 100 m) and fills missing street and city from coordinates with a public geocoder, at most one request per second. An address found this way can point at the neighbouring building.
- Filter: keep gyms, fitness clubs and crossfit. Drop outdoor gyms, yoga, pilates, dance and martial-arts studios, private places and places without a name.
- The result is a reviewed file in the repository. A second script loads it into the database, keyed by the OpenStreetMap id: running it again updates rows, never duplicates and never deletes.
- Both clients show "© OpenStreetMap" in the gym picker (ODbL licence).

## Backend

- `Gym`: `id`, `name`, `street?`, `city?`, `latitude?`, `longitude?`, `osmId?` (unique), `creatorUserId?` (null = visible to everyone, as in `Exercise`), timestamps.
- `Workout.gymId?` and `User.defaultGymId?`; deleting a gym sets them to null. The migration only adds.
- `gymName` stays. With `gymId`, the server also stores the gym's name in `gymName`, so older clients keep showing it. When an older client changes `gymName` without sending `gymId`, the link is cleared, so the two never disagree.
- REST for the PWA: `GET /api/gyms` (global + own), `POST`, `PATCH /:id`, `DELETE /:id` with the exercise rules: own only, global only for an admin. Workout create and update accept `gymId`; `PATCH /api/auth/me` accepts `defaultGymId`. A gym the user cannot see (deleted, or private to someone else) is never linked: the workout is still saved with its `gymName`, so no training is lost, and setting it as the default gym is refused. `POST` accepts an id made by the client, so a retry never creates a second gym.
- Sync: its own trigger for `gyms`, `gyms` in the pull, push operations `gym.create|update|delete` and `profile.setDefaultGym`, and `gymId` in the workout operations.

## Clients

- The "Siłownia" field in the new-workout form and in workout editing opens a picker: search field, results (name, then street and city), "Bez siłowni" and "Dodaj siłownię".
- With an empty search the picker shows the default gym, then recently used ones. Results: names starting with the text first, then other matches; at most 30.
- Search ignores case and Polish diacritics and matches every typed word in name, street or city. Shared fixture `shared/parity/gymSearch.json`.
- Add form: name (required), street, city, and for an admin "Widoczna dla wszystkich".
- The default gym is set in Ustawienia → Trening and belongs to the account, so it is the same in both clients.
- App: new local table. After the update the app runs one full snapshot, because an older build may already have moved its cursor past the gym rows. Unsent changes are kept.
- PWA: new IndexedDB store, refreshed with the other data; adding a gym offline uses the existing queue and temporary ids.

## Rollout

1. PR 1: backend, migration, data file and scripts. Merging to `dev` runs the migration on the database shared with production, so a fresh, checked backup comes first. Loading the list is a separate step after the merge, with its own confirmation from the owner.
2. PR 2: both clients.

Undo: the load step can be reverted by deleting rows with an `osmId`; the new columns are unused by older versions.

## Checks

- Integration: visibility between two users, admin-only global gyms, `gymName`/`gymId` rules, delete sets null, import run twice.
- Sync protocol: create a gym offline and use it in a workout in the same push; a private gym never reaches another user.
- An installed older build: pulls rows with the new fields and gym changes without an error.
- Both clients: search fixture, picker, default gym in a new workout, offline use.

## Left to the builder

Names of internal modules, picker layout details, and the exact geocoder as long as its terms allow this use. An ADR records the data source, the visibility rule and the `gymName` rule.
