# Exercise video: "Zobacz filmik" in both clients (design)

Date: 2026-11-29 · Size: project (migration + sync + both clients + new native dependency)

## Intent

Users already see two photos per exercise, the start and end positions. A short video showing one repetition and the return explains the movement better. The owner wants the photos kept, plus a **"Zobacz filmik"** button that opens the video in a separate view. This applies to both the PWA and the native app.

## Goals / non-goals / anti-goals

- Goal: the photo modal (`ExercisePhotoButton`, PWA and app) keeps both photos. Below them, a "Zobacz filmik" button opens a separate video view. The video plays in a loop, muted, inline, with no controls needed.
- Goal: the button appears only when the exercise has a video. Today that is 19 approved; more are added in batches.
- Goal (owner): videos load from the network on demand so the device is not loaded down. Videos of exercises in the user's **favourite plans** are cached on the device and play offline.
- Non-goal: several videos per exercise, audio, user-uploaded videos, video in the exercise editor.
- Anti-goal: anything that breaks old app builds or the PWA on the current API. The change stays additive.

## What exists today

- `Exercise` is synced. The trigger `gg_sync_exercises` logs every row change, and the pull returns exercises with `photos` (ordered by stage). The app stores exercises in SQLite (`mobile/src/db/schema.ts`, `exercises` table, photos as JSON).
- Photos are files in `backend/uploads/exercise-photos/`, served at `/uploads/...` and deployed with the backend. Rows are written by `backend/scripts/exercise-photos.ts`.
- `UserFavoritePlan` exists. Both clients know the user's favourite plans and their items.
- PWA: `vite-plugin-pwa` with Workbox. App: Expo SDK 58, `expo-image`, no video library.
- Approved videos: `backend/backups/photo-runs/videos/approved/<slug>.mp4` (720×720 H.264, no audio, 130–560 KB, 4–6 s).

## Approaches (owner picked 1)

1. **Chosen: nullable `videoUrl` column on `Exercise`.** It is one additive column. The existing exercise trigger and pull carry it, and the app gains one SQLite column. Old clients ignore the field. Trade-off: one video per exercise.
2. A separate `ExerciseVideo` table, like photos. It allows several videos, but needs a new trigger, a pull section and a local table. That is about three times the work for a need nobody has.
3. No DB change: derive the URL from the photo name and probe it. Rejected because it needs a request per open, cannot know availability offline, and relies on a hidden naming contract.

## Decided

- **Data**: Prisma migration adds `Exercise.videoUrl String?` (`exercises.video_url`). The value is a relative path like photos: `exercise-videos/<slug>_<exerciseId>.mp4`. REST exercise responses and sync pull include `videoUrl` as an additive field. API.md and openapi are updated. Writing it is admin tooling only: extend `exercise-photos.ts` (or a sibling script) with a manifest entry `{exerciseId, videoUrl}` and the same gates (prod backup, dry run with HTTP 200, single transaction). No REST/sync write path for users.
- **Files**: `backend/uploads/exercise-videos/`, served by the same static `/uploads` route, deployed with the backend like photos. Files go out before rows, and a replacement gets a new name (`-v2`) because of client caches.
- **UI, both clients**:
  - In the photo modal, under the photos, show a "Zobacz filmik" button, only if `videoUrl` is set.
  - Tapping it opens a second modal/screen titled with the exercise name. The video sits in a square frame, autoplay, loop, muted, `playsInline`, with no audio track.
  - Show a loading state while it buffers. If it fails offline, show "Filmik niedostępny offline" with no crash.
  - The photo-button logic is otherwise unchanged. An exercise with a video but no photos is not a case today; if it happens, the button logic needs a look.
- **Native player**: add `expo-video`. This is a native module, so it **needs a new native build**. The owner installs over the cable (`npx expo run:ios`) and will do that build themselves later. No EAS work is in scope. It cannot ship over the air. The app must not crash on an older binary: the video view is only reachable in the new build, because the code that imports `expo-video` ships together with the binary.
- **Caching (owner's rule)**:
  - Default is streaming on tap, no prefetch.
  - Favourite plans: after a sync or a favourites change, download the videos of the exercises in the user's favourite plans.
    - App: `expo-file-system` into the cache directory, keyed by URL. The player uses the local file when present, otherwise the network URL. Remove files no longer in any favourite plan.
    - PWA: a dedicated Cache Storage cache. Fill it with the favourite-plan video URLs and serve them cache-first through a Workbox runtime route for `/uploads/exercise-videos/`. Evict entries no longer needed.
  - Size budget: about 0.5 MB × the exercises in favourite plans, typically under 20 MB. Downloads go one at a time in the background. A failure is silent and retried on the next sync.
- **Shared logic and parity**: "which video URLs should be cached" = the union of `exercise.videoUrl` over items of favourite plans. It lives in both clients (`frontend/src/utils/`, `mobile/src/domain/`) with a shared fixture `shared/parity/videoCache.json`.
- **Tests**:
  - backend: an itest that pull returns `videoUrl`;
  - both clients: the button shows only with `videoUrl`, and the parity fixture for the cache set;
  - app: typecheck, lint, Jest.

## Answers to the builder check (calls made by Claude, marked as such)

- **Files in git**: yes, mp4s are committed to `backend/uploads/exercise-videos/` exactly like the photos (same Railway deploy path). They are copied from `backend/backups/photo-runs/videos/approved/` (gitignored) as part of the shipping step. About 0.5 MB each. (Existing practice.)
- **Trigger**: `gg_sync_exercises` is `AFTER INSERT OR UPDATE OR DELETE … FOR EACH ROW`. Setting `videoUrl` by `UPDATE` logs a change, so existing devices re-pull those rows. No extra touch is needed.
- **Release order** (Claude's call):
  1. Backend migration plus pull/REST field first. The plan must verify that old app builds ignore unknown fields in the pull, and add a test.
  2. Then the files and `videoUrl` rows.
  3. Then the PWA, and the new app build with its SQLite migration.
  Rows written before the new build exist still reach it, because the client migration must trigger a full exercise re-pull, or the rows are re-touched after the build ships. The plan decides which, with a test.
- **Offline guarantee** (Claude's call): best-effort. Downloads retry on every sync. If the file is missing offline, "Filmik niedostępny offline" is shown. No Wi-Fi-only restriction, since the whole set is usually under 20 MB.
- **Cache set** (Claude's call): exercises of every plan the user has favourited (own, built-in or community) that the user can see, and that have a `videoUrl`. The parity fixture defines inputs as plans + favourites + exercises, and the output as a sorted list of URLs.
- **PWA on iOS Safari** (Claude's call): it must play offline from the cache. Use `workbox-range-requests` on the video route. The route is **cache-only-if-present, else network without caching**, so tap-to-stream never fills the cache. Only the favourites sync writes it.

## Left to the builder

- Exact modal and stacking UX per platform (second modal vs pushed screen in the app).
- Workbox config details and the cache name.
- Where the app triggers the favourite-video sync (after pull, on favourite toggle).
- Script shape for writing `videoUrl` rows.
