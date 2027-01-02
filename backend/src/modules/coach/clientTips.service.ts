import { BadRequestError } from "../../common/errors.js";
import { isGlobalCreatorId } from "../../config/constants.js";
import { runInUserTx } from "../../config/txContext.js";
import * as repo from "./coach.repository.js";
import type { TipDto } from "./coach.schema.js";
import { requireClient } from "./coach.service.js";

/**
 * What a coach asks for at the trainee's next workout with an exercise (ADR 177): a weight, repetitions, own words, any of them.
 * One per exercise; a new one takes the place of the last. Clients tell from the workouts whether it was used, so nothing is written then.
 */
// A type alias, not an interface: Prisma's JSON input accepts it.
export type CoachTip = { weight: number | null; reps: number | null; note: string | null; at: string };
type CoachTips = Record<string, CoachTip>;

const tipsOf = async (clientId: string) => ((await repo.findTips(clientId)) ?? {}) as CoachTips;

export const getTips = async (coachId: string, clientId: string) => {
  await requireClient(coachId, clientId);
  return tipsOf(clientId);
};

/** Nothing in it takes the message back. */
export const saveTip = (coachId: string, clientId: string, exerciseId: string, { weight, reps, note }: TipDto) =>
  runInUserTx(clientId, async () => {
    await requireClient(coachId, clientId);
    const { [exerciseId]: _, ...others } = await tipsOf(clientId);
    let tips: CoachTips = others;
    if (weight !== null || reps !== null || note) {
      const [exercise] = await repo.findExercises([exerciseId]);
      if (!exercise || !(isGlobalCreatorId(exercise.creatorUserId) || exercise.creatorUserId === clientId)) throw new BadRequestError("Ta osoba nie ma takiego ćwiczenia");
      tips = { ...others, [exerciseId]: { weight, reps, note: note || null, at: new Date().toISOString() } };
    }
    await repo.saveTips(clientId, tips);
    return tips;
  });
