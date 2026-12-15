# Gyms, PR 1 (backend and data) Implementation Plan

> **For agentic workers:** use superpowers:executing-plans. The owner approved the spec and asked to start; executed natively in one session.

**Goal:** gyms in the database, REST and sync, linked to workouts and to the account, plus a reviewed list for Poland.

**Architecture:** a `gym` module shaped like `exercise` (null creator = visible to everyone). One function decides the `gymId` / `gymName` pair for REST and sync. Own triggers write `sync_changes`; the existing trigger function is not touched.

**Tech Stack:** Express, Prisma 5, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-gyms-design.md`

## Global Constraints

- The migration only adds. Dev and prod share the database; never run it or the import there without a checked backup and the owner's word.
- User-facing strings are Polish, code and comments English.
- An installed older build and the older production backend keep working.

## Review Focus

- The PWA edit form resends an unchanged `gymName`: the link must stay.
- A gym deleted or hidden while the device was offline: the workout is still saved, without the link.
- A repeated create (retry) with the same id: one gym.
- Another user's private gym: never listed, linked, or set as default.
- The import run twice, or after a name change in the source: no duplicates.

## Tasks

- [ ] 1. Schema and migration: `Gym`, `Workout.gymId`, `User.defaultGymId`, triggers. `docs/database/gyms.md`, `workouts.md`, `users.md`.
- [ ] 2. `gym.service.ts`: `listGyms(userId)`, `findVisibleGym(id, userId)`, `createGym(data, actor, stamp?)`, `updateGym(id, data, actor, stamp?)`, `deleteGym(id, actor)`, `resolveGymLink(userId, input, current)`. Routes `GET|POST /api/gyms`, `PATCH|DELETE /api/gyms/:id`.
- [ ] 3. Workout create/update, `PATCH /api/auth/me`, data export.
- [ ] 4. Sync: pull `gyms`, push `gym.create|update|delete`, `profile.setDefaultGym { id, gymId }`, `gymId` in workout operations.
- [ ] 5. Integration tests in `gym.itest.ts` covering the spec's checks and the Review Focus.
- [ ] 6. `scripts/gyms-osm.ts` (download, filter, deduplicate, fill addresses) → `prisma/data/gyms-pl.json`; `scripts/gyms-import.ts` (upsert by `osmId`, dry run unless `--apply`).
- [ ] 7. API docs, OpenAPI, Postman, ADR 018.
