export type CompletionKind = "no-exercises" | "no-sets" | "empty-exercises" | "ready";

export interface CompletionPlan {
  kind: CompletionKind;
  /** Only for `empty-exercises`: the workout items without sets, in workout order. */
  emptyItemIds: string[];
  names: string[];
}

/**
 * What finishing a workout needs (#202). Parity fixture: shared/parity/completionPlan.json. When only some exercises
 * lack sets the client offers to remove them; with no sets at all it keeps the blocking message.
 */
export function planCompletion(items: { id: string; name: string; sets: number }[]): CompletionPlan {
  if (items.length === 0) return { kind: "no-exercises", emptyItemIds: [], names: [] };
  const empty = items.filter((i) => i.sets === 0);
  if (empty.length === 0) return { kind: "ready", emptyItemIds: [], names: [] };
  if (empty.length === items.length) return { kind: "no-sets", emptyItemIds: [], names: [] };
  return { kind: "empty-exercises", emptyItemIds: empty.map((i) => i.id), names: empty.map((i) => i.name) };
}
