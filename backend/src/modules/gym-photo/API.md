# Gym Photo Endpoints

All need a Bearer token. The user's own photo of an exercise's machine in one gym (#502, ADR 105): at most one per exercise and gym, seen only by its owner. Online only, it is not part of sync.

GymPhoto: `{ image, updatedAt }`; `image` is a JPEG in base64, without the `data:` prefix.

- `GET /api/gym-photos/:exerciseId/:gymId` -> the photo, or `data: null` when the user has none there.
- `PUT /api/gym-photos/:exerciseId/:gymId` `{ image }` -> the saved photo; replaces the previous one. Not a JPEG or over 500 000 characters answers `400`, so does the 201st photo of one user. An exercise or gym the user cannot see answers `404`.
- `DELETE /api/gym-photos/:exerciseId/:gymId` -> `204`, also when there was none.

The account export (`GET /api/auth/export`) holds the photos as `gymPhotos`. Deleting the account, the exercise or the gym deletes the photo.
