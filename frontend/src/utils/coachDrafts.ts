/** Where a coach's unsent drafts are kept in this browser (ADR 074): one key per coach, trainee and plan. */
const OF_COACH = (coachId: string) => `gymgate_coach_draft:${coachId}:`;
/** The owner of the drafts made in the admin panel (ADR 108), so "Podopieczni" does not clear them. */
export const adminDrafts = (userId: string) => `admin-${userId}`;
export const draftPrefix = (coachId: string, clientId: string) => `${OF_COACH(coachId)}${clientId}:`;

/** Drops this coach's drafts for everybody else: people who ended the cooperation, or all of them with the account. */
export function keepDraftsOf(coachId: string, clientIds: readonly string[]): void {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(OF_COACH(coachId)) && !clientIds.some((id) => key.startsWith(draftPrefix(coachId, id)))) localStorage.removeItem(key);
  }
}
