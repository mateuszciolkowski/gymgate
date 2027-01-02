# Coach API

Coach and trainee (ADR 074). Base path `/api/coach`, every endpoint needs `Authorization: Bearer <token>`.

| Endpoint | Who | Answer |
|---|---|---|
| `GET /me` | both | `{ coach: { linkId, name, weightAndGym } \| null, isCoach, notices[], settingsNotices[] }`; both lists are the unread ones, newest first; `settingsNotices` = `{ id, coachName, changes[], createdAt }` (see Settings) |
| `POST /invites` | coach | 201 `{ id, code, expiresAt }`; the code is shown only here. 400 with 20 open invitations |
| `POST /invites/preview` `{ code }` | trainee | `{ coachName }`, links nothing |
| `POST /invites/accept` `{ code, weightAndGym? }` | trainee | `{ coachName }`. `weightAndGym: true` only when the consent question named them (ADR 175). 409: has a coach already |
| `PATCH /links/:id` `{ weightAndGym }` | trainee | 204; gives or takes back the consent. 404: not their active link |
| `DELETE /links/:id` | both | 204; ends the link or cancels an invitation |
| `POST /notices/seen` `{ ids }` | trainee | 204; ids of both kinds |
| `GET /clients` | coach | `{ clients: [{ linkId, userId, firstName, lastName, lastWorkoutAt, recentWorkouts[], activePlanName }], invites: [{ id, expiresAt }] }`, longest without a workout first; `recentWorkouts` = dates of the last 8 days |
| `GET /clients/:clientId/plans` | coach | `{ plans[], activePlanKey, exercises[], changedByClient }`; `exercises` = that person's own ones, `changedByClient` = plan key to the time of a change made after the coach's last send |
| `GET /clients/:clientId/workouts` | coach | `{ workouts[] }`: completed ones, newest first, with exercises and sets; never notes, gyms, machines, the place or a running workout |
| `POST /clients/:clientId/plans/publish` | coach | `{ planKey, version, noticeId }` |
| `POST /clients/:clientId/active-plan` `{ planKey }` | coach | `{ planKey }`; no notice when it already is the active one |
| `DELETE /clients/:clientId/plans/:planKey` | coach | 204. 409: the active plan |
| `GET /clients/:clientId/settings` | coach | `{ hintSettings, trainingSettings, weeklyGoals, timedExercises, gym?, bodyWeights? }`; the first four null when never set, the last two only with the consent |
| `PATCH /clients/:clientId/settings` | coach | the settings after the change, as in GET |
| `GET /clients/:clientId/tips` | coach | `{ [exerciseId]: { weight, reps, note, at } }`, `{}` without any (see Message at an exercise) |
| `PUT /clients/:clientId/tips/:exerciseId` `{ weight, reps, note }` | coach | all of them after the change, as in GET |

An unknown, used and expired code all answer 404 `Kod jest nieprawidłowy lub wygasł`; the own code 400. Preview and accept
together: 20 tries per 15 minutes per user. Every `/clients/:clientId` endpoint answers 403 without an active link.

## Publish

```json
{
  "planKey": "programId, or the id of a one-day plan; null = a new plan",
  "name": "FBW",
  "days": [{ "id": "uuid or null (new day)", "dayName": "A", "shortName": null, "dayOptional": false, "exerciseIds": [], "alternatives": {}, "supersetGroups": {} }],
  "base": [{ "id": "uuid", "updatedAt": "as loaded" }],
  "activate": false
}
```

The whole plan, in one transaction: a day missing from `days` is deleted, the order of `days` is the order of the plan.
`dayName: null` = a one-day plan (exactly one day); a plan never turns from one kind into the other. `shortName` is used for a
new day only.

- `base` must match the plan's present rows, otherwise 409 `Plan zmienił się w trakcie edycji`.
- `version` is the new version of every day, or null when only names, day order, extra days, alternatives, supersets or the
  active plan changed. A new plan is version 1.
- 400: nothing changed, a name the trainee already uses, a repeated day name, an exercise that is neither shared nor the
  trainee's own.
- One notice: `kind` `CREATED` or `UPDATED`, `changes` as in `planChanges.ts` (`planRenamedFrom` = the former name of a renamed plan with days), `activePlanName` when it became the active plan.

## Settings

The body of `PATCH` has at least one of `hintSettings`, `trainingSettings`, `weeklyGoals`, `exerciseTimed`, `defaultGymId`, `bodyWeight`, each
as in `PATCH /api/auth/me`; only what was sent changes (ADR 174). Without the consent `defaultGymId` and `bodyWeight` are 403
`Ta osoba nie udostępnia wagi i siłowni` and nothing of the body is saved; a gym the trainee cannot see is 404. 400: an empty body, a wrong value, or `Ta osoba nie ma takiego
ćwiczenia` (neither shared nor the trainee's own).

`gym` = `{ defaultGym: { id, name } \| null, own[] }` (`own` = gyms only the trainee sees), `bodyWeights` = `[{ date, kg }]`, oldest first.

`changes` = `[{ key, exerciseId?, exerciseName?, date?, before, after }]`. `key` is the name of the setting, `weeklyGoal`, `defaultGym`, `bodyWeight` with its `date`, or for one
exercise `ranges`, `sets`, `muted`, `timed`. The trainee has at most one unread message per coach: a later change replaces it
with a new one (a new id) that joins both, and a setting put back leaves it.

## Message at an exercise

What the coach asks for at the trainee's next workout with the exercise (ADR 177). `weight` (kg, above 0), `reps` (1 to 1000) and `note` (own
words, up to 500 characters) are all required and each may be null. A new message takes the place of the last one; all null, or an empty note alone,
takes it back. 400: a wrong value, or `Ta osoba nie ma takiego ćwiczenia`. The trainee gets it in the profile (`coachTips` in `GET /api/auth/me` and sync
pull). The server does not mark it as used: it is, once a completed workout with `createdAt` after `at` has a working set of the exercise.
The end of the cooperation removes all of them.

## Sync

`plan.update`, `plan.newVersion`, `plan.delete` and `profile.setActivePlan` made before the coach's last send for that plan
answer `superseded`.
