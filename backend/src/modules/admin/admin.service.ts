import type { Prisma } from "@prisma/client";
import { NotFoundError } from "../../common/errors.js";
import { completedWorkouts, planNames } from "../coach/coach.repository.js";
import type { PublishDto } from "../coach/coach.schema.js";
import { deletePlanAs, plansForEditor, publishPlanAs, setActivePlanAs, type PlanEditor } from "../coach/coach.service.js";
import * as repo from "./admin.repository.js";

/** Admin panel (ADR 107, 108): looking at people and changing their plans. Both leave an entry in the log. */

const MAX_USERS = 200;
const MAX_LOG = 200;
/** The privacy policy promises it. */
const LOG_MS = 365 * 24 * 60 * 60 * 1000;
/** The panel reads the person again after each change; that is still the same visit. */
const VISIT_MS = 10 * 60 * 1000;
/** Signs the notice the person gets, instead of a coach's name. */
const SIGNATURE = "Administrator GymGate";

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
  if (!(await repo.loggedSince(adminId, userId, new Date(Date.now() - VISIT_MS)))) await repo.addLog(adminId, userId, "OPENED");
  await repo.dropLogBefore(new Date(Date.now() - LOG_MS));
  const [[user], plans, workouts] = await Promise.all([withActivity([person]), plansForEditor(userId), completedWorkouts(userId)]);
  return { user: user!, ...plans, workouts };
};

// ---- changing plans: the coach's code, with an admin instead of a link --------------

const asAdmin = (adminId: string, userId: string): PlanEditor => ({
  authorize: async () => {
    if (!(await repo.findUser(userId))) throw new NotFoundError("Nie ma takiego konta");
    return { id: adminId, name: SIGNATURE };
  },
  record: ({ kind, ...details }) => repo.addLog(adminId, userId, `PLAN_${kind}`, details as unknown as Prisma.InputJsonValue),
});

export const publishPlan = (adminId: string, userId: string, dto: PublishDto) => publishPlanAs(asAdmin(adminId, userId), userId, dto);
export const setActivePlan = (adminId: string, userId: string, planKey: string) => setActivePlanAs(asAdmin(adminId, userId), userId, planKey);
export const deletePlan = (adminId: string, userId: string, planKey: string) => deletePlanAs(asAdmin(adminId, userId), userId, planKey);

export const listLog = async () => {
  const entries = await repo.findLog(MAX_LOG);
  const people = await repo.namesOf([...new Set(entries.flatMap((e) => [e.adminUserId, e.subjectUserId]))]);
  const nameOf = (id: string) => {
    const person = people.find((p) => p.id === id);
    return person ? `${person.firstName} ${person.lastName}`.trim() : null;
  };
  return { entries: entries.map((e) => ({ id: e.id, action: e.action, planName: (e.details as { planName?: string } | null)?.planName ?? null, createdAt: e.createdAt, adminName: nameOf(e.adminUserId), subjectName: nameOf(e.subjectUserId) })) };
};
