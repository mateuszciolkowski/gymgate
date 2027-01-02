/** Which requests of the two clients are an activity of the person (#637, ADR 140). Pure: no database. */

export type Table = "workout" | "item" | "set" | "exercise" | "plan" | "gym" | "gymMachine" | "user";
/** The record an activity is about; its name is read from the database. */
export interface About {
  table: Table;
  id: string;
}
export interface SetResult {
  weight?: number;
  repetitions?: number;
  durationSeconds?: number;
}
export interface Activity {
  action: string;
  about?: About;
  /** Known without the database: the record is new or carries its name in the request. */
  name?: string;
  result?: SetResult;
  /** When the person did it, if not now (the app sends changes made offline later). */
  at?: Date;
}

type Body = Record<string, unknown>;

const about = (table: Table, id: unknown): Pick<Activity, "about"> => (typeof id === "string" ? { about: { table, id } } : {});
const named = (name: unknown): Pick<Activity, "name"> => (typeof name === "string" && name ? { name } : {});
const numberOf = (value: unknown) => (value === null || value === undefined || !Number.isFinite(Number(value)) ? undefined : Number(value));

const resultOf = (body: Body): Pick<Activity, "result"> => {
  const result: SetResult = {};
  for (const key of ["weight", "repetitions", "durationSeconds"] as const) {
    const value = numberOf(body[key]);
    if (value !== undefined) result[key] = value;
  }
  return { result };
};

/** `PATCH /api/auth/me` carries one of several settings. The body weight itself is never written down. */
const profile = (body: Body): Activity[] => {
  const found: Activity[] = [];
  if ("firstName" in body || "lastName" in body || "phone" in body) found.push({ action: "account.profile" });
  if ("defaultGymId" in body) found.push({ action: "profile.setDefaultGym", ...about("gym", body.defaultGymId) });
  if ("weeklyGoals" in body) found.push({ action: "profile.setWeeklyGoals" });
  if ("bodyWeight" in body) found.push({ action: "profile.setBodyWeight" });
  if ("exerciseTimed" in body) found.push({ action: "profile.setExerciseTimed", ...about("exercise", (body.exerciseTimed as Body | null)?.exerciseId) });
  if ("hintSettings" in body) found.push({ action: "profile.setHintSettings" });
  if ("trainingSettings" in body) found.push({ action: "profile.setTrainingSettings" });
  if ("activePlanKey" in body) found.push({ action: "profile.setActivePlan", ...about("plan", body.activePlanKey) });
  return found;
};

const workoutChange = (id: string, body: Body): Activity[] => [
  { action: body.status === "COMPLETED" ? "workout.complete" : body.status === "DRAFT" ? "workout.reopen" : "workout.update", ...about("workout", id) },
];

type Route = [method: string, path: RegExp, activities: (ids: string[], body: Body) => Activity[]];
const one = (action: string, table?: Table, at = 0) => (ids: string[]): Activity[] => [{ action, ...(table && about(table, ids[at])) }];

/** Changes only; `/api/admin` has its own log, and what is missing here is not written down. */
const ROUTES: Route[] = [
  ["PATCH", /^auth\/me$/, (_, body) => profile(body)],
  ["POST", /^auth\/change-password$/, one("account.password")],
  ["POST", /^auth\/change-email$/, one("account.email")],
  ["GET", /^auth\/export$/, one("account.export")],
  ["POST", /^workouts$/, (_, body) => [{ action: "workout.create", ...named(body.workoutName), ...about("plan", body.workoutPlanId) }]],
  ["DELETE", /^workouts\/active$/, one("workout.leave")],
  ["PATCH", /^workouts\/items\/([^/]+)$/, one("item.update", "item")],
  ["DELETE", /^workouts\/items\/([^/]+)$/, one("item.delete", "item")],
  ["POST", /^workouts\/items\/([^/]+)\/sets$/, ([id], body) => [{ action: "set.add", ...about("item", id), ...resultOf(body) }]],
  ["PATCH", /^workouts\/sets\/([^/]+)$/, ([id], body) => [{ action: "set.update", ...about("set", id), ...resultOf(body) }]],
  ["DELETE", /^workouts\/sets\/([^/]+)$/, one("set.delete", "set")],
  ["POST", /^workouts\/([^/]+)\/exercises$/, (_, body) => [{ action: "item.add", ...about("exercise", body.exerciseId) }]],
  ["POST", /^workouts\/([^/]+)\/skip-plan-exercise$/, (_, body) => [{ action: "workout.skipPlanExercise", ...about("exercise", body.exerciseId) }]],
  ["PATCH", /^workouts\/([^/]+)$/, ([id], body) => workoutChange(id!, body)],
  ["DELETE", /^workouts\/([^/]+)$/, one("workout.delete", "workout")],
  ["POST", /^shares\/workouts\/([^/]+)$/, one("workout.share", "workout")],
  ["DELETE", /^shares\/workouts\/([^/]+)$/, one("workout.unshare", "workout")],
  ["POST", /^plans$/, (_, body) => [{ action: "plan.create", ...named(body.name) }]],
  ["PUT", /^plans\/([^/]+)$/, one("plan.update", "plan")],
  ["DELETE", /^plans\/([^/]+)$/, one("plan.delete", "plan")],
  ["POST", /^plans\/([^/]+)\/versions$/, one("plan.newVersion", "plan")],
  ["POST", /^plans\/([^/]+)\/duplicate$/, one("plan.duplicate", "plan")],
  ["POST", /^plans\/([^/]+)\/favorite$/, one("plan.favorite", "plan")],
  ["DELETE", /^plans\/([^/]+)\/favorite$/, one("plan.unfavorite", "plan")],
  ["POST", /^exercises$/, (_, body) => [{ action: "exercise.create", ...named(body.name) }]],
  ["PATCH", /^exercises\/([^/]+)$/, one("exercise.update", "exercise")],
  ["DELETE", /^exercises\/([^/]+)$/, one("exercise.delete", "exercise")],
  ["POST", /^gyms$/, (_, body) => [{ action: "gym.create", ...named(body.name) }]],
  ["PATCH", /^gyms\/([^/]+)$/, one("gym.update", "gym")],
  ["DELETE", /^gyms\/([^/]+)$/, one("gym.delete", "gym")],
  ["POST", /^gym-machines$/, (_, body) => [{ action: "gymMachine.create", ...named(body.name) }]],
  ["PATCH", /^gym-machines\/([^/]+)$/, one("gymMachine.update", "gymMachine")],
  ["DELETE", /^gym-machines\/([^/]+)$/, one("gymMachine.delete", "gymMachine")],
  ["PUT", /^gym-machines\/([^/]+)\/photo$/, one("gymPhoto.save", "gymMachine")],
  ["DELETE", /^gym-machines\/([^/]+)\/photo$/, one("gymPhoto.delete", "gymMachine")],
  ["PUT", /^gym-photos\/([^/]+)\/[^/]+$/, one("gymPhoto.save", "exercise")],
  ["DELETE", /^gym-photos\/([^/]+)\/[^/]+$/, one("gymPhoto.delete", "exercise")],
  ["POST", /^coach\/invites$/, one("coach.invite")],
  ["POST", /^coach\/invites\/accept$/, one("coach.accept")],
  ["PATCH", /^coach\/links\/([^/]+)$/, (_, body) => [{ action: body.weightAndGym === true ? "coach.share" : "coach.unshare" }]],
  ["DELETE", /^coach\/links\/([^/]+)$/, one("coach.end")],
  ["POST", /^coach\/clients\/([^/]+)\/plans\/publish$/, one("coach.publish", "user")],
  ["DELETE", /^coach\/clients\/([^/]+)\/plans\/[^/]+$/, one("coach.removePlan", "user")],
  ["POST", /^coach\/clients\/([^/]+)\/active-plan$/, one("coach.activePlan", "user")],
  ["PATCH", /^coach\/clients\/([^/]+)\/settings$/, one("coach.settings", "user")],
  ["PUT", /^coach\/clients\/([^/]+)\/tips\/[^/]+$/, one("coach.tip", "user")],
  ["POST", /^feedback$/, one("feedback.send")],
];

export const requestActivities = (method: string, url: string, body: unknown): Activity[] => {
  const path = url.split("?")[0]!.replace(/^\/api\//, "").replace(/\/$/, "");
  for (const [m, pattern, activities] of ROUTES) {
    const match = m === method ? pattern.exec(path) : null;
    if (match) return activities(match.slice(1), (body ?? {}) as Body);
  }
  return [];
};

const TABLES: Record<string, Table> = { workout: "workout", item: "item", set: "set", exercise: "exercise", plan: "plan", gym: "gym", gymMachine: "gymMachine" };

/** One operation of `POST /api/sync/push`; the action is its type. */
export const operationActivity = (op: Body, now: Date): Activity => {
  const type = String(op.type);
  const sent = new Date(String(op.at));
  // A phone's clock may be ahead.
  const base = { action: type, at: sent < now ? sent : now };
  switch (type) {
    case "workout.create":
      return { ...base, ...named(op.workoutName), ...about("plan", op.workoutPlanId) };
    case "workout.skipPlanExercise":
    case "item.add":
    case "profile.setExerciseTimed":
      return { ...base, ...about("exercise", op.exerciseId) };
    case "set.add":
      return { ...base, ...about("item", op.itemId), ...resultOf(op) };
    case "set.update":
      return { ...base, ...about("set", op.id), ...resultOf(op) };
    case "profile.setDefaultGym":
      return { ...base, ...about("gym", op.gymId) };
    case "profile.setActivePlan":
      return { ...base, ...about("plan", op.planKey) };
    default: {
      const table = TABLES[type.split(".")[0]!];
      return { ...base, ...named(op.name), ...(table && about(table, op.id)) };
    }
  }
};

/** What the journal's filter "Co" picks: actions that start like this. */
export const KINDS = {
  visit: ["app.", "account.login", "account.register"],
  workout: ["workout.", "item.", "set."],
  plan: ["plan.", "profile.setActivePlan"],
  exercise: ["exercise.", "profile.setExerciseTimed"],
  gym: ["gym.", "gymMachine.", "gymPhoto.", "profile.setDefaultGym"],
  account: ["account.", "profile."],
  other: ["coach.", "feedback."],
} as const satisfies Record<string, readonly string[]>;
export type Kind = keyof typeof KINDS;
