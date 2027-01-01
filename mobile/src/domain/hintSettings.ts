import { DEFAULT_PROGRESSION, parseProgressionSettings, type ProgressionSettings, type RepRange } from "./progression";

/**
 * Hint settings on the account (#592, ADR 149). Clients send only what changed, exercise by exercise, and the server
 * merges it: two devices that change different things never overwrite each other. The same file is in both clients.
 */
const PLAIN = ["enabled", "repMin", "repMax", "extraSets", "addWeight", "addReps", "lighter", "pace", "commonRange", "defaultSets", "useBodyWeight"] as const;

export interface HintChange extends Partial<Pick<ProgressionSettings, (typeof PLAIN)[number]>> {
  /** Null takes the exercise's own choice away. */
  ranges?: Record<string, RepRange | null>;
  sets?: Record<string, number | null>;
  /** True = no suggestions for the exercise. */
  muted?: Record<string, boolean>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const mutedMap = (ids: readonly string[]): Record<string, boolean> => Object.fromEntries(ids.map((id) => [id, true]));

function mapChange<T>(before: Record<string, T>, after: Record<string, T>, gone: T): Record<string, T> | null {
  const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((id) => !same(before[id], after[id]));
  return changed.length > 0 ? Object.fromEntries(changed.map((id) => [id, after[id] ?? gone])) : null;
}

/** What differs between two states of the settings; null when nothing does. */
export function hintChange(before: ProgressionSettings, after: ProgressionSettings): HintChange | null {
  const plain = PLAIN.filter((key) => !same(before[key], after[key]));
  // The two ends of the range go together: mixed from two devices they could be the wrong way round.
  const keys = plain.includes("repMin") || plain.includes("repMax") ? [...new Set([...plain, "repMin" as const, "repMax" as const])] : plain;
  const ranges = mapChange<RepRange | null>(before.ranges, after.ranges, null);
  const sets = mapChange<number | null>(before.sets, after.sets, null);
  const muted = mapChange<boolean>(mutedMap(before.muted), mutedMap(after.muted), false);
  const change: HintChange = { ...Object.fromEntries(keys.map((key) => [key, after[key]])), ...(ranges && { ranges }), ...(sets && { sets }), ...(muted && { muted }) };
  return Object.keys(change).length > 0 ? change : null;
}

/** Two changes one after the other as one. */
export const joinHintChanges = (first: HintChange | null, second: HintChange | null): HintChange => ({
  ...first,
  ...second,
  ...((first?.ranges || second?.ranges) && { ranges: { ...first?.ranges, ...second?.ranges } }),
  ...((first?.sets || second?.sets) && { sets: { ...first?.sets, ...second?.sets } }),
  ...((first?.muted || second?.muted) && { muted: { ...first?.muted, ...second?.muted } }),
});

/** The settings to use: the account's, with the changes of this device it does not have yet. */
export function hintSettingsOf(account: HintChange | null, waiting: HintChange | null): ProgressionSettings {
  const { ranges, sets, muted, ...plain } = joinHintChanges(account, waiting);
  const kept = (map: object | undefined) => Object.fromEntries(Object.entries(map ?? {}).filter(([, value]) => value !== null && value !== false));
  return parseProgressionSettings(JSON.stringify({ ...DEFAULT_PROGRESSION, ...plain, ranges: kept(ranges), sets: kept(sets), muted: Object.keys(kept(muted)) }));
}

/**
 * What this device has set and the account does not know: sent once, before the account's settings are taken over, so a
 * coach's first change (ADR 174) never hides what the person had set here. Key by key, as the training settings (ADR 173).
 */
export function missingHints(account: HintChange, device: ProgressionSettings): HintChange | null {
  const { ranges, sets, muted, repMin, repMax, ...plain } = hintChange(DEFAULT_PROGRESSION, device) ?? {};
  const unknown = <T>(map: Record<string, T> | undefined, known: object | undefined): Record<string, T> | undefined => {
    const left = Object.entries(map ?? {}).filter(([id]) => !(id in (known ?? {})));
    return left.length > 0 ? Object.fromEntries(left) : undefined;
  };
  const maps = { ranges: unknown(ranges, account.ranges), sets: unknown(sets, account.sets), muted: unknown(muted, account.muted) };
  const ends = repMin !== undefined && repMax !== undefined && account.repMin === undefined && account.repMax === undefined ? { repMin, repMax } : {};
  const missing = Object.fromEntries([...Object.entries({ ...plain, ...ends }).filter(([key]) => !(key in account)), ...Object.entries(maps).filter(([, map]) => map)]) as HintChange;
  return Object.keys(missing).length > 0 ? missing : null;
}
