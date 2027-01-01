import type { Prisma } from "@prisma/client";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../common/errors.js";
import { renderMailHtml, sendMailInBackground } from "../../common/mailer.js";
import { BUILT_IN_USER_ID } from "../../config/constants.js";
import { runInUserTx } from "../../config/txContext.js";
import { requestPasswordReset, requirePassword, sendEmailChange as mailEmailChange } from "../auth/auth.account.service.js";
import { eraseAccount } from "../auth/auth.service.js";
import { joinChanges, saveSettingsAs, settingsFor, type SettingChange } from "../coach/clientSettings.service.js";
import { completedWorkouts, planNames } from "../coach/coach.repository.js";
import type { PublishDto, SettingsDto } from "../coach/coach.schema.js";
import { deletePlanAs, plansForEditor, publishPlanAs, setActivePlanAs, type PlanEditor } from "../coach/coach.service.js";
import * as activity from "../activity/activity.service.js";
import type { ActivityQuery } from "./admin.schema.js";
import * as repo from "./admin.repository.js";

/** Admin panel (ADR 107, 108, 110): looking at people, changing their plans and accounts. Everything leaves an entry in the log. */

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

const wordsOf = (q: string) => q.split(/\s+/).filter(Boolean);

/** The most recently active first; `more` = there are people the list does not show, so search. */
export const listUsers = async (q = "") => {
  const people = await repo.findUsers(wordsOf(q), MAX_USERS + 1);
  const users = await withActivity(people.slice(0, MAX_USERS));
  users.sort((a, b) => (b.lastWorkoutAt?.getTime() ?? 0) - (a.lastWorkoutAt?.getTime() ?? 0));
  return { users, more: people.length > MAX_USERS };
};

const visit = async (adminId: string, userId: string) => {
  const person = await repo.findUser(userId);
  if (!person) throw new NotFoundError("Nie ma takiego konta");
  // Before the answer: nothing is shown without an entry.
  if (!(await repo.loggedSince(adminId, userId, new Date(Date.now() - VISIT_MS)))) await repo.addLog(adminId, userId, "OPENED");
  return person;
};

export const openUser = async (adminId: string, userId: string) => {
  const person = await visit(adminId, userId);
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

// ---- training settings (ADR 174): no message to the person, only the log ------------

const SETTINGS_CHANGED = "SETTINGS_CHANGED";
/** An admin never sees anybody's body weight (ADR 175). */
const ACCESS = { gym: true, weight: false };

export const getSettings = async (adminId: string, userId: string) => {
  await visit(adminId, userId);
  return settingsFor(userId, ACCESS);
};

/** Changes of one visit are one entry. */
const logSettings = async (adminId: string, userId: string, changes: SettingChange[]) => {
  const earlier = await repo.takeLogSince(adminId, userId, SETTINGS_CHANGED, new Date(Date.now() - VISIT_MS));
  const all = [...earlier.map((e) => (e.details as unknown as { changes: SettingChange[] }).changes), changes].reduce(joinChanges);
  await repo.addLog(adminId, userId, SETTINGS_CHANGED, { changes: all } as unknown as Prisma.InputJsonValue);
};

export const saveSettings = (adminId: string, userId: string, dto: SettingsDto) =>
  saveSettingsAs(
    {
      authorize: async () => {
        if (!(await repo.findUser(userId))) throw new NotFoundError("Nie ma takiego konta");
        return { who: null, access: ACCESS };
      },
      record: (_, changes) => logSettings(adminId, userId, changes),
    },
    userId,
    dto,
  );

// ---- the account (ADR 110) --------------------------------------------------------

/** Time to take a deletion back; the final step is refused earlier. */
const DELETION_WAIT_MS = 14 * 24 * 60 * 60 * 1000;

/** Opens "Zobacz jak ta osoba": the middleware lets the admin read as this person only after this entry. */
export const startView = async (adminId: string, userId: string) => {
  if (!(await repo.findUser(userId))) throw new NotFoundError("Nie ma takiego konta");
  await repo.addLog(adminId, userId, "VIEWED");
};

/** An admin changes their own account in Ustawienia, and never another admin's. */
const findPerson = async (adminId: string, userId: string) => {
  const person = await repo.findUser(userId);
  if (!person) throw new NotFoundError("Nie ma takiego konta");
  if (person.isAdmin || userId === adminId || userId === BUILT_IN_USER_ID) throw new ForbiddenError("Konta administratora nie zmienisz w panelu");
  return person;
};

/** The change and its entry, both or none. */
const changeAccount = (adminId: string, userId: string, action: string, data: Parameters<typeof repo.updateAccount>[1], endSessions = false, details?: Prisma.InputJsonValue) =>
  runInUserTx(userId, async () => {
    await repo.updateAccount(userId, data, endSessions);
    await repo.addLog(adminId, userId, `ACCOUNT_${action}`, details);
  });

export const renameUser = async (adminId: string, userId: string, { password, firstName, lastName }: { password: string; firstName: string; lastName: string }) => {
  const before = await findPerson(adminId, userId);
  await requirePassword(adminId, password);
  await changeAccount(adminId, userId, "RENAMED", { firstName, lastName }, false, {
    before: `${before.firstName} ${before.lastName}`.trim(),
    after: `${firstName} ${lastName}`.trim(),
  });
};

/** The address changes only when the person opens the link sent to the new one. */
export const sendEmailChange = async (adminId: string, userId: string, { password, newEmail }: { password: string; newEmail: string }) => {
  const person = await findPerson(adminId, userId);
  await requirePassword(adminId, password);
  if (newEmail.toLowerCase() === person.email.toLowerCase()) throw new BadRequestError("To jest obecny adres e-mail tego konta");
  await mailEmailChange(person, newEmail);
  await repo.addLog(adminId, userId, "ACCOUNT_EMAIL_LINK");
};

export const sendPasswordLink = async (adminId: string, userId: string) => {
  const person = await findPerson(adminId, userId);
  await requestPasswordReset(person.email);
  await repo.addLog(adminId, userId, "ACCOUNT_PASSWORD_LINK");
};

export const logoutEverywhere = async (adminId: string, userId: string) => {
  await findPerson(adminId, userId);
  await changeAccount(adminId, userId, "LOGGED_OUT", {}, true);
};

const confirmDeletion = async (adminId: string, userId: string, { email, password }: { email: string; password: string }) => {
  const person = await findPerson(adminId, userId);
  if (email.toLowerCase() !== person.email.toLowerCase()) throw new BadRequestError("To nie jest e-mail tego konta");
  await requirePassword(adminId, password);
  return person;
};

/** First step: the person cannot sign in, nothing is erased. */
export const requestDeletion = async (adminId: string, userId: string, confirmation: { email: string; password: string }) => {
  const person = await confirmDeletion(adminId, userId, confirmation);
  if (person.deletionRequestedAt) throw new ConflictError("To konto już czeka na usunięcie");
  await changeAccount(adminId, userId, "DELETION_REQUESTED", { deletionRequestedAt: new Date() }, true);
  const lines = ["Administrator GymGate zablokował Twoje konto i oznaczył je do usunięcia. Dane możemy usunąć najwcześniej za 14 dni.", "Jeśli to pomyłka albo chcesz dostać kopię swoich danych, napisz na adres kontaktowy podany w Regulaminie."];
  sendMailInBackground({
    to: person.email,
    subject: "GymGate: konto czeka na usunięcie",
    text: `Cześć ${person.firstName},\n\n${lines.join("\n\n")}`,
    html: renderMailHtml({ heading: "Konto czeka na usunięcie", paragraphs: [`Cześć ${person.firstName},`, ...lines] }),
  });
};

export const cancelDeletion = async (adminId: string, userId: string) => {
  const person = await findPerson(adminId, userId);
  if (!person.deletionRequestedAt) throw new ConflictError("To konto nie czeka na usunięcie");
  await changeAccount(adminId, userId, "DELETION_CANCELLED", { deletionRequestedAt: null });
};

/** Last step, by hand: nothing erases an account by itself. */
export const deleteForGood = async (adminId: string, userId: string, confirmation: { email: string; password: string }) => {
  const person = await confirmDeletion(adminId, userId, confirmation);
  if (!person.deletionRequestedAt || Date.now() - person.deletionRequestedAt.getTime() < DELETION_WAIT_MS) {
    throw new ConflictError("Konto można usunąć dopiero po 14 dniach od zablokowania");
  }
  await repo.addLog(adminId, userId, "ACCOUNT_DELETED");
  await eraseAccount(person);
};

export const listLog = async () => {
  const entries = await repo.findLog(MAX_LOG);
  const people = await repo.namesOf([...new Set(entries.flatMap((e) => [e.adminUserId, e.subjectUserId]))]);
  const nameOf = (id: string) => {
    const person = people.find((p) => p.id === id);
    return person ? `${person.firstName} ${person.lastName}`.trim() : null;
  };
  return { entries: entries.map((e) => ({ id: e.id, action: e.action, planName: (e.details as { planName?: string } | null)?.planName ?? null, exerciseName: (e.details as { exerciseName?: string } | null)?.exerciseName ?? null, machineName: (e.details as { machineName?: string } | null)?.machineName ?? null, settings: e.action === SETTINGS_CHANGED ? ((e.details as { changes?: unknown } | null)?.changes ?? null) : null, createdAt: e.createdAt, adminName: nameOf(e.adminUserId), subjectName: nameOf(e.subjectUserId) })) };
};

/** What people do in both clients (ADR 140); `q` finds the person as in the list of people. */
export const listActivity = ({ q = "", ...filter }: ActivityQuery) => activity.listActivity(repo.matchesWords(wordsOf(q)), filter);
