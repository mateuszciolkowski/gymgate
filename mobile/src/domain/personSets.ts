import { hintSettingsOf } from "./hintSettings";
import type { PersonSettings, SettingsChange } from "./personSettings";
import { exerciseRepRange, exerciseTargetSets, suggestsFor, type RepRange } from "./progression";
import { measuredInTime } from "./timedSets";

type SetExercise = Parameters<typeof exerciseRepRange>[0] & { timed?: boolean | null };

/** "3 × 6-8" of one exercise as another person has it: their own choice, else their default, moved to `usualReps` as in a workout (D-231). */
export function personSets(settings: PersonSettings, exercise: SetExercise, usualReps?: number | null) {
  const hints = hintSettingsOf(settings.hintSettings, null);
  const ends = (ranges: typeof hints.ranges) => {
    const { repMin, repMax } = exerciseRepRange(exercise, { ...hints, ranges }, usualReps);
    return { repMin, repMax };
  };
  const timed = measuredInTime(exercise, settings.timedExercises);
  const { sets } = exerciseTargetSets(exercise.id, hints);
  const range = ends(hints.ranges);
  return {
    timed,
    sets,
    defaultSets: hints.defaultSets,
    range,
    fallback: ends({}),
    /** Null = this person has hints off for every exercise. */
    suggests: hints.enabled ? suggestsFor(exercise.id, hints) : null,
    text: `${sets} × ${timed ? "czas" : `${range.repMin}-${range.repMax}`}`,
  };
}

/** Only what differs from what the person has, so their message lists nothing else; null = nothing to save. */
export function personSetsChange(settings: PersonSettings, id: string, range: RepRange | null, sets: number | null, suggests: boolean): SettingsChange | null {
  const hints = hintSettingsOf(settings.hintSettings, null);
  const own = hints.ranges[id] ?? null;
  const change = {
    ...((own?.repMin !== range?.repMin || own?.repMax !== range?.repMax) && { ranges: { [id]: range } }),
    ...((hints.sets[id] ?? null) !== sets && { sets: { [id]: sets } }),
    ...(hints.enabled && suggestsFor(id, hints) !== suggests && { muted: { [id]: !suggests } }),
  };
  return Object.keys(change).length > 0 ? { hintSettings: change } : null;
}
