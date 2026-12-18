interface VersionedPlan {
  name: string;
  creatorUserId: string | null;
  createdAt: string;
}

export interface PlanGroup<P> {
  /** The newest version. */
  plan: P;
  /** The other versions, newest first. */
  older: P[];
}

const VERSION_SUFFIX = /^(.*\S)\s+-\s+v(\d+)$/i;

/**
 * Groups plans that are versions of one plan ("… - v1", "… - v4") and keeps the newest as the head (#338).
 * The group stands where its head was in `plans`. Fixture `planVersions.json`.
 */
export function groupPlanVersions<P extends VersionedPlan>(plans: P[]): PlanGroup<P>[] {
  const groups = new Map<string, { version: number; created: number; plan: P }[]>();
  plans.forEach((plan, i) => {
    const m = VERSION_SUFFIX.exec(plan.name.trim());
    // A plan without a version suffix is a group of its own (the index keeps equal names apart).
    const key = m ? `${plan.creatorUserId ?? ""}\u0000${m[1].toLowerCase()}` : `solo\u0000${i}`;
    const list = groups.get(key) ?? [];
    list.push({ version: m ? Number(m[2]) : 0, created: new Date(plan.createdAt).getTime(), plan });
    groups.set(key, list);
  });
  const newestFirst = (a: { version: number; created: number }, b: { version: number; created: number }) =>
    b.version - a.version || b.created - a.created;
  const byHead = new Map<P, PlanGroup<P>>();
  for (const list of groups.values()) {
    list.sort(newestFirst);
    byHead.set(list[0].plan, { plan: list[0].plan, older: list.slice(1).map((x) => x.plan) });
  }
  return plans.flatMap((p) => byHead.get(p) ?? []);
}
