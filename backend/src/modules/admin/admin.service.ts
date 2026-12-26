import { NotFoundError } from "../../common/errors.js";
import { completedWorkouts, planNames } from "../coach/coach.repository.js";
import { PlanService } from "../plan/plan.service.js";
import * as repo from "./admin.repository.js";

/** Admin panel (ADR 107), stage 1: looking only. Every opened person leaves an entry in the log. */

const MAX_USERS = 200;
const MAX_LOG = 200;
/** The privacy policy promises it. */
const LOG_MS = 365 * 24 * 60 * 60 * 1000;
const planService = new PlanService();

type Person = NonNullable<Awaited<ReturnType<typeof repo.findUser>>>;

const withActivity = async (people: Person[]) => {
  const ids = people.map((p) => p.id);
  const [totals, plans] = await Promise.all([repo.workoutTotals(ids), planNames(ids)]);
  return people.map(({ activePlanKey, id, ...person }) => {
    const total = totals.find((t) => t.userId === id);
    const active = plans.find((p) => p.creatorUserId === id && (p.programId ?? p.id) === activePlanKey);
    return {
      userId: id,
      ...person,
      lastWorkoutAt: total?._max.workoutDate ?? null,
      workoutCount: total?._count._all ?? 0,
      activePlanName: active ? (active.programName ?? active.name) : null,
    };
  });
};

/** The most recently active first; `more` = there are people the list does not show, so search. */
export const listUsers = async (q = "") => {
  const people = await repo.findUsers(q.split(/\s+/).filter(Boolean), MAX_USERS + 1);
  const users = await withActivity(people.slice(0, MAX_USERS));
  users.sort((a, b) => (b.lastWorkoutAt?.getTime() ?? 0) - (a.lastWorkoutAt?.getTime() ?? 0));
  return { users, more: people.length > MAX_USERS };
};

export const openUser = async (adminId: string, userId: string) => {
  const person = await repo.findUser(userId);
  if (!person) throw new NotFoundError("Nie ma takiego konta");
  // Before the answer: nothing is shown without an entry.
  await repo.addLog(adminId, userId, "OPENED");
  await repo.dropLogBefore(new Date(Date.now() - LOG_MS));
  const [[user], plans, workouts] = await Promise.all([withActivity([person]), planService.getAllPlans("mine", userId), completedWorkouts(userId)]);
  return { user: user!, plans, activePlanKey: person.activePlanKey, workouts };
};

export const listLog = async () => {
  const entries = await repo.findLog(MAX_LOG);
  const people = await repo.namesOf([...new Set(entries.flatMap((e) => [e.adminUserId, e.subjectUserId]))]);
  const nameOf = (id: string) => {
    const person = people.find((p) => p.id === id);
    return person ? `${person.firstName} ${person.lastName}`.trim() : null;
  };
  return { entries: entries.map((e) => ({ id: e.id, action: e.action, createdAt: e.createdAt, adminName: nameOf(e.adminUserId), subjectName: nameOf(e.subjectUserId) })) };
};
