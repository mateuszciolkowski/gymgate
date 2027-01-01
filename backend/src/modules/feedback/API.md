# Feedback module

Both clients. Responses use `{ success, data }` / `{ success: false, error }`.

## POST /api/feedback

Auth: Bearer JWT. Limit: 20 reports per hour per user (429, #157). Both clients queue a report refused with 429 and send it later.

Request:

```json
{
  "type": "BUG | IDEA | OTHER",
  "message": "3–2000 characters, trimmed",
  "context": { "client": "pwa | app", "appVersion": "1.0.0", "platform": "ios 18.2", "screen": "stats" }
}
```

`appVersion`, `platform` and `screen` are optional. Response `201`: `{ "success": true, "data": null }`.

The server creates an issue in the GitHub repository (`GITHUB_FEEDBACK_REPO`, default `mateuszciolkowski/gymgate`) with labels `feedback` and `bug` / `enhancement` / `question` by type. The repository is public: the issue carries the message, the context and a 10-character hash of the user id, never the e-mail or name; `@` and `#<number>` in user text are broken so they notify no one.

| Code | When |
|---|---|
| 400 | `Nieprawidłowe dane` (with `details`) |
| 401 | no or invalid token |
| 429 | `Zbyt wiele zgłoszeń. Spróbuj ponownie później.` |
| 502 | GitHub refused the issue (logged) |
| 503 | production without `GITHUB_FEEDBACK_TOKEN` |

Offline (#144): both clients keep a report that could not reach the server (app: `feedback_queue` table, PWA: IndexedDB metadata `pendingFeedback`) and send the same body later, oldest first. A queued report the server answers with a 4xx other than 429 is dropped; 429 and 5xx keep it for the next try.

Env: `GITHUB_FEEDBACK_TOKEN` (fine-grained token, this repository only, Issues: read and write), `GITHUB_FEEDBACK_REPO`. Without a token, development logs the issue instead of sending it, and tests collect it in `createdIssues`.

An admin reads and closes the reports in the panel: `GET /api/admin/feedback` and `PATCH /api/admin/feedback/:number` (`admin/API.md`, ADR 176).
