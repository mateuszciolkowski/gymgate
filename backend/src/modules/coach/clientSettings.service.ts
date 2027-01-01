import { BadRequestError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { runInUserTx } from "../../config/txContext.js";
import { saveHintSettings } from "../user/hintSettings.js";
import { saveTimedExercise } from "../user/timedExercises.js";
import { saveTrainingSettings } from "../user/trainingSettings.js";
import { saveWeeklyGoals, type WeeklyGoal } from "../user/weeklyGoals.js";
import type { SettingsDto } from "./coach.schema.js";
import * as repo from "./coach.repository.js";
import { requireClient, nameOf } from "./coach.service.js";

/** Training settings of another person, changed by their coach or an admin (ADR 174). One code, two kinds of trace. */

/** One setting: `exerciseName` only for a setting of one exercise. */
// A type alias, not an interface: Prisma's JSON input accepts it.
export type SettingChange = { key: string; exerciseId?: string; exerciseName?: string; before: unknown; after: unknown };

export interface SettingsEditor<Who> {
  /** Throws when they may not. */
  authorize: () => Promise<Who>;
  /** Leaves the trace, in the same transaction. */
  record: (who: Who, changes: SettingChange[]) => Promise<unknown>;
}

const PER_EXERCISE = ["ranges", "sets", "muted"] as const;
const idOf = (c: SettingChange) => `${c.key}:${c.exerciseId ?? ""}`;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const goalOf = (goals: unknown) => (goals as WeeklyGoal[] | null)?.at(-1)?.goal ?? null;

/** Two lists one after the other as one: the first `before`, the last `after`. */
export const joinChanges = (first: readonly SettingChange[], second: readonly SettingChange[]): SettingChange[] => {
  const joined = new Map(first.map((c) => [idOf(c), c]));
  for (const c of second) joined.set(idOf(c), { ...c, before: joined.has(idOf(c)) ? joined.get(idOf(c))!.before : c.before });
  return [...joined.values()];
};
export const realChanges = (changes: readonly SettingChange[]) => changes.filter((c) => !same(c.before, c.after));

type Stored = Awaited<ReturnType<typeof repo.findSettings>>;

/** What the change really does to the stored settings. A value set for the first time counts, also when it is the default. */
function changesOf(stored: Stored, dto: SettingsDto, names: ReadonlyMap<string, string>): SettingChange[] {
  const hints = (stored.hintSettings ?? {}) as Record<string, unknown>;
  const training = (stored.trainingSettings ?? {}) as Record<string, unknown>;
  const { ranges, sets, muted, ...plain } = dto.hintSettings ?? {};
  const found: SettingChange[] = [
    ...Object.entries(plain).map(([key, after]) => ({ key, before: hints[key] ?? null, after })),
    ...Object.entries(dto.trainingSettings ?? {}).map(([key, after]) => ({ key, before: training[key] ?? null, after })),
  ];
  if (dto.weeklyGoals) found.push({ key: "weeklyGoal", before: goalOf(stored.weeklyGoals), after: goalOf(dto.weeklyGoals) });
  const ofExercise = (key: string, exerciseId: string, before: unknown, after: unknown) =>
    found.push({ key, exerciseId, exerciseName: names.get(exerciseId)!, before, after });
  for (const key of PER_EXERCISE) {
    const before = (hints[key] ?? {}) as Record<string, unknown>;
    const none = key === "muted" ? false : null;
    for (const [id, after] of Object.entries({ ranges, sets, muted }[key] ?? {})) ofExercise(key, id, before[id] ?? none, after);
  }
  if (dto.exerciseTimed) {
    const { exerciseId, timed } = dto.exerciseTimed;
    ofExercise("timed", exerciseId, (stored.timedExercises as Record<string, boolean> | null)?.[exerciseId] ?? null, timed);
  }
  return realChanges(found);
}

/** Names of the exercises, all of them shared ones or this person's own. */
const namesOf = async (dto: SettingsDto, clientId: string) => {
  const ids = new Set(PER_EXERCISE.flatMap((key) => Object.keys(dto.hintSettings?.[key] ?? {})));
  if (dto.exerciseTimed) ids.add(dto.exerciseTimed.exerciseId);
  if (ids.size === 0) return new Map<string, string>();
  const usable = (await repo.findExercises([...ids])).filter((e) => isGlobalCreatorId(e.creatorUserId) || e.creatorUserId === clientId);
  if (usable.length !== ids.size) throw new BadRequestError("Ta osoba nie ma takiego ćwiczenia");
  return new Map(usable.map((e) => [e.id, e.name]));
};

/** Only what was sent is changed; the last change to arrive wins, as between two devices of one person. */
export const saveSettingsAs = <Who>(editor: SettingsEditor<Who>, clientId: string, dto: SettingsDto) =>
  runInUserTx(clientId, async () => {
    const who = await editor.authorize();
    const changes = changesOf(await repo.findSettings(clientId), dto, await namesOf(dto, clientId));
    if (changes.length > 0) {
      if (dto.hintSettings) await saveHintSettings(clientId, dto.hintSettings);
      if (dto.trainingSettings) await saveTrainingSettings(clientId, dto.trainingSettings);
      if (dto.weeklyGoals) await saveWeeklyGoals(clientId, dto.weeklyGoals);
      if (dto.exerciseTimed) await saveTimedExercise(clientId, dto.exerciseTimed);
      await editor.record(who, changes);
    }
    return repo.findSettings(clientId);
  });

// ---- the coach ----------------------------------------------------------------------

export const getSettings = async (coachId: string, clientId: string) => {
  await requireClient(coachId, clientId);
  return repo.findSettings(clientId);
};

/**
 * The trainee gets one message however many settings were changed before they looked. A new row replaces the unread one,
 * so accepting the older message never hides a change that came after it.
 */
const noticeOf = async (clientId: string, coach: { id: string; firstName: string; lastName: string }, changes: SettingChange[]) => {
  const unread = await repo.takeUnseenSettingsNotices(clientId, coach.id);
  const all = realChanges([...unread.map((n) => n.changes as SettingChange[]), changes].reduce(joinChanges));
  if (all.length > 0) await repo.createSettingsNotice({ clientUserId: clientId, coachUserId: coach.id, coachName: nameOf(coach), changes: all as object[], createdAt: new Date() });
};

export const saveSettings = (coachId: string, clientId: string, dto: SettingsDto) =>
  saveSettingsAs({ authorize: async () => (await requireClient(coachId, clientId)).coach, record: (coach, changes) => noticeOf(clientId, coach, changes) }, clientId, dto);
