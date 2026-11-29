# Exercise video ("Zobacz filmik") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exercises with a video show a "Zobacz filmik" button in the photo modal. It opens a separate looping, muted video view in the PWA and the native app. Videos of favourite-plan exercises are cached for offline use.

**Architecture:**
- An additive nullable `Exercise.videoUrl` travels through REST and sync pull. Old app builds drop it via `pickCols`.
- Both clients render a `ExerciseVideoButton` and video view.
- A shared pure function picks the favourite-plan video URLs (parity fixture). Each client caches those URLs in its own store: Workbox Cache Storage in the PWA, `expo-file-system` in the app.

**Tech Stack:** Prisma/Postgres, Express, Vitest; React/Vite + vite-plugin-pwa (generateSW); Expo SDK 58 + `expo-video` + `expo-file-system`, Jest.

**Spec:** `docs/superpowers/specs/2026-11-29-exercise-video-design.md`

## Global Constraints

- Additive only. Column `exercises.video_url TEXT NULL`. No field is removed or renamed.
- `videoUrl` is a relative path `exercise-videos/<slug>_<exerciseId>.mp4`, resolved like photos: `${API_BASE}/uploads/<path>`, or an absolute http(s) URL is used as is.
- Copy, exactly: button "Zobacz filmik". Offline error "Filmik niedostępny offline". Modal title = exercise name.
- Video: autoplay, loop, muted, inline (`playsInline`), no controls, square frame.
- The cache set holds only favourite-plan exercises with `videoUrl`. Tap-to-stream never writes the cache.
- The two-clients hook needs `frontend/src` and `mobile/src` changes in the same commit for client logic.
- No AI attribution in commits/PRs. Ask before every push. Backup prod before any prod write.
- The native build is the owner's job (`npx expo run:ios`). No EAS.

## Review Focus

- Old app build pulling `videoUrl`: must not crash. `pickCols` drops it. Covered by a mobile apply test (Task 3).
- A new app build with existing local rows that lack `video_url` must backfill. The migration resets `sync_state.cursor` to force a snapshot (Task 3 test).
- Exercise with `videoUrl` but no photos: there is no photo button, so the video is unreachable. Accepted for now (no such data). Keep the photo button's `return null`, and note it in the PR.
- Favourite plan that references an exercise the user cannot see, or an exercise without video: skipped. Covered by a parity fixture case (Task 2).
- Video URL changes (`-v2`): the old cached file is evicted and the new one fetched. Covered by a cache-diff unit test in each client (Tasks 4/5).

---

### Task 1: Backend: `videoUrl` column, pull, REST, docs, script support

**Files:**
- Modify: `backend/prisma/schema.prisma` (Exercise: `videoUrl String?`)
- Create: `backend/prisma/migrations/20261129120000_add_exercise_video_url/migration.sql` (`ALTER TABLE "exercises" ADD COLUMN "video_url" TEXT;`)
- Modify: `backend/src/modules/sync/sync.pull.repository.ts` (`exerciseSelect` adds `videoUrl: true`)
- Modify: `backend/scripts/exercise-photos.ts` (a manifest entry `{ exerciseId, videoUrl }` sets the column; the file check regex for `exercise-videos/…\.mp4`; HTTP 200 check as for photos)
- Modify: `backend/src/modules/exercise/API.md`, `docs/api/openapi.yaml` (Exercise gains `videoUrl: string | null`)
- Test: `backend/src/modules/sync/sync-pull.itest.ts`, `backend/scripts/exercise-photos.test.ts`

**Interfaces:**
- Produces: the pull exercise shape `{…, videoUrl: string | null, photos: […]}`. REST exercise objects include `videoUrl`, because `include` returns all scalars.
- Produces: the manifest entry type `{ exerciseId: string; videoUrl: string }`. A `planStages` call ignores it.

- [ ] Step 1: Write the failing itest `"pull returns exercise videoUrl"`. Create an exercise with `videoUrl: "exercise-videos/x_<id>.mp4"`, pull, and assert `exercise.videoUrl` equals it. Assert null for an exercise without a video.
- [ ] Step 2: Run `cd backend && npm run test:integration -- sync-pull`. Expect FAIL (unknown field / undefined).
- [ ] Step 3: Add the schema field and migration (backup first: `npm run --prefix backend backup:sql`, local DB only), then add `videoUrl` to `exerciseSelect`.
- [ ] Step 4: Re-run. Expect PASS. Run `npm run typecheck`.
- [ ] Step 5: Write the failing unit test in `exercise-photos.test.ts`. A video entry is classified as `video`, file regex `^exercise-videos\/[a-z0-9-]+_[0-9a-f-]{36}(-v\d+)?\.mp4$` accepts a good name and rejects `.mov`. Then implement and expect PASS.
- [ ] Step 6: Update docs. Commit: `feat(backend): exercise videoUrl column in REST and sync pull`.

### Task 2: Shared cache-set logic + parity fixture (both clients)

**Files:**
- Create: `shared/parity/videoCache.json`
- Create: `frontend/src/utils/videoCache.ts`, `mobile/src/domain/videoCache.ts`
- Test: `frontend/src/utils/parity.test.ts`, `mobile/src/domain/parity.test.ts` (case `videoCache`)

**Interfaces:**
- Produces: `favoriteVideoUrls(plans: {isFavorite: boolean; items: {exerciseId: string}[]}[], exercises: {id: string; videoUrl?: string | null}[]): string[]`. It returns unique `videoUrl` values of exercises present in `exercises` that occur in items of favourite plans, sorted ascending.
- Produces: `diffCache(cached: string[], wanted: string[]): { add: string[]; remove: string[] }`.

- [ ] Step 1: Write the fixture with cases:
  - "favourite with videos" (2 exercises, 1 has a video, so 1 URL);
  - "non-favourite ignored";
  - "exercise not visible skipped" (the item references a missing id);
  - "duplicates across plans deduped";
  - "diff" (cached `[a,b]`, wanted `[b,c]`, so add `[c]`, remove `[a]`).
- [ ] Step 2: Add the `videoCache` case to both runners, mirroring the `photoOrder` case style. Run both and expect FAIL.
- [ ] Step 3: Implement both files identically.
- [ ] Step 4: Run `cd frontend && npx vitest run src/utils/parity.test.ts` and `cd mobile && npx jest src/domain/parity.test.ts`. Expect PASS.
- [ ] Step 5: Commit both clients: `feat: shared favourite-plan video cache set (PWA + app)`.

### Task 3: App data: SQLite column + backfill + types

**Files:**
- Modify: `mobile/src/db/schema.ts` (exercises: `videoUrl: text("video_url")`)
- Create via `cd mobile && npm run db:generate`: a new drizzle migration. Append `UPDATE sync_state SET cursor = NULL;` to the generated SQL before `genMigrations.mjs` regenerates `migrations.ts` (re-run the script after editing).
- Modify: the mobile exercise domain type (where `photos` is typed for `WorkoutItem["exercise"]`) to add `videoUrl?: string | null`.
- Test: `mobile/src/sync/apply.test.ts` (or the existing apply test file), `mobile/src/db/` migration test if present.

**Interfaces:**
- Consumes: the pull shape from Task 1.
- Produces: the local exercise row has `videoUrl: string | null`, available wherever exercises are read (`WorkoutItemCard`, `ExerciseList`).

- [ ] Step 1: Write the failing test `"apply stores exercise videoUrl"`. Apply a pull page with an exercise carrying `videoUrl` and assert the row has it. Also test `"unknown pull fields are ignored"` (an extra field `foo` doesn't throw).
- [ ] Step 2: Run `cd mobile && npx jest src/sync`. Expect FAIL.
- [ ] Step 3: Add the column, generate the migration, append the cursor reset, regenerate `migrations.ts`, and add the type.
- [ ] Step 4: Write a test that after migrations `sync_state.cursor` is NULL, using the existing migration test harness, or assert the SQL string contains the reset if no harness exists. Expect PASS.
- [ ] Step 5: Run `npm run typecheck && npm run lint && npx jest`. Expect all to pass.
- [ ] Step 6: Commit this step together with Task 4 or 5 to satisfy the two-clients hook. If it is committed alone, use `Only-app: local schema for videoUrl (PWA reads it from REST)`.

### Task 4: PWA UI + caching

**Files:**
- Create: `frontend/src/features/exercises/components/ExerciseVideoButton.tsx`
- Modify: `frontend/src/features/exercises/components/ExercisePhotoButton.tsx` (accept `videoUrl?: string | null` and render `ExerciseVideoButton` under the photos)
- Modify: the callers `WorkoutItemCard.tsx` and `ExerciseList.tsx` (pass `videoUrl`)
- Modify: `frontend/src/types/workout.ts` (Exercise `videoUrl?: string | null`)
- Create: `frontend/src/utils/videoCacheSync.ts` (`syncFavoriteVideos(urls: string[]): Promise<void>` using `caches.open("gg-exercise-videos")`, `diffCache`, fetching with `cache.add` one at a time, ignoring failures)
- Modify: `frontend/vite.config.ts` (a Workbox `runtimeCaching` entry for `/uploads/exercise-videos/`: handler `CacheOnly` with fallback to the network. Implement as a custom handler, or as a `NetworkOnly` route plus a fetch-handler plugin that checks `gg-exercise-videos` first, with `rangeRequests: true`)
- Modify: the place where plans/exercises load in `DataContext` (`useDataStore` / `useDataSync`). After load and after a favourite toggle, call `syncFavoriteVideos(favoriteVideoUrls(...).map(resolveUrl))`.
- Test: `ExerciseVideoButton.test.tsx`, `videoCacheSync.test.ts`

**Interfaces:**
- Consumes: `favoriteVideoUrls`, `diffCache` (Task 2).
- Produces: `ExerciseVideoButton({ videoUrl, exerciseName }: { videoUrl?: string | null; exerciseName: string })`, which renders null without `videoUrl`.

- [ ] Step 1: Write failing tests:
  - the button is absent when `videoUrl` is null;
  - it is present with label "Zobacz filmik" when set;
  - clicking it opens a modal with a `<video>` having `loop`, `muted`, `autoPlay` and `playsInline`, plus the resolved src;
  - `syncFavoriteVideos` adds new URLs, deletes removed ones, and swallows a failed fetch (mock `caches`).
- [ ] Step 2: Run `cd frontend && npx vitest run src/features/exercises src/utils/videoCacheSync.test.ts`. Expect FAIL.
- [ ] Step 3: Implement. On a `<video>` `onError` while `!navigator.onLine`, show "Filmik niedostępny offline".
- [ ] Step 4: Run the tests and expect PASS. Then run `npm run typecheck && npm run lint`.

### Task 5: App UI + caching + expo-video

**Files:**
- Modify: `mobile/package.json` via `cd mobile && npx expo install expo-video expo-file-system`. Add the `expo-video` plugin to `app.json`/`app.config` if the docs require it.
- Create: `mobile/src/features/workouts/ExerciseVideoButton.tsx` (a button "Zobacz filmik", then a `Modal` with an `expo-video` `VideoView`; `useVideoPlayer(source, p => { p.loop = true; p.muted = true; p.play(); })`, `nativeControls={false}`, square)
- Modify: `mobile/src/features/workouts/ExercisePhotoButton.tsx` (accept `videoUrl` and render the button under the photos), and its callers.
- Create: `mobile/src/features/exercises/videoCache.ts` (`syncFavoriteVideos(urls: string[]): Promise<void>` into `FileSystem.cacheDirectory + "exercise-videos/"`, with a file name from a URL hash; `localVideoUri(url: string): Promise<string | null>`)
- Modify: the sync engine after a successful pull, and the favourite toggle: call `syncFavoriteVideos(favoriteVideoUrls(localPlans, localExercises).map(resolveUrl))`.
- Test: `ExerciseVideoButton.test.tsx`, `videoCache.test.ts` (mock `expo-file-system` and `expo-video` in Jest)

**Interfaces:**
- Consumes: `favoriteVideoUrls`, `diffCache` (Task 2), and the local `videoUrl` (Task 3).
- Produces: `ExerciseVideoButton({ videoUrl, exerciseName })`. The source is `localVideoUri(url) ?? url`.

- [ ] Step 1: Write failing tests:
  - no button without `videoUrl`;
  - the button "Zobacz filmik" opens the modal and renders `VideoView` (mocked);
  - the player is configured with loop/muted;
  - `syncFavoriteVideos` downloads the new ones, deletes the removed ones, and survives a download rejection;
  - `localVideoUri` returns the cached path when the file exists.
- [ ] Step 2: Run `cd mobile && npx jest src/features`. Expect FAIL.
- [ ] Step 3: Implement. On a player error without a local file, show "Filmik niedostępny offline".
- [ ] Step 4: Run `npm run typecheck && npm run lint && npx jest`. Expect PASS.
- [ ] Step 5: Commit Tasks 3–5 client code together (both clients in one commit): `feat: "Zobacz filmik" with favourite-plan video caching (PWA + app)`. Record in `mobile/docs/PARYTET.md` that videos are at parity.

### Task 6: Ship backend + PWA, upload videos (owner gates)

- [ ] Step 1: Ask the owner to push. Open the PR to `dev`, wait for CI, and merge only if the owner says so. Merging to main runs `prisma migrate deploy` on Railway. Take a fresh prod backup before that merge.
- [ ] Step 2: Copy the approved videos to `backend/uploads/exercise-videos/<slug>_<exerciseId>.mp4`, using names from `videos/jobs.tsv` (slug, exerciseId). Commit, push and deploy (with an owner yes), and wait for HTTP 200.
- [ ] Step 3: Write a manifest of `{exerciseId, videoUrl}` entries. Dry run against prod, take a fresh backup, then `--commit`. Verify with `list`.
- [ ] Step 4: Tell the owner the app needs `npx expo run:ios` for the video player, and that the PWA works after deploy.
