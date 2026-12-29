/**
 * Fills one existing account with about a year and a half of realistic training, for manual tests.
 *
 *   GYMGATE_PASSWORD='…' npx tsx scripts/seed-demo-account.ts --email <account> [--api <url>] [--weeks 78]
 *
 * It signs in as that account and sends the same operations the app does (POST /api/sync/push), so it can only write the
 * account's own data, and statistics and the sync log are made by the server. It never deletes or publishes anything.
 * An account that already has workouts this script did not make is refused. Ids and operation ids come from the account
 * and the date, so an interrupted run can be started again and adds only what is missing.
 */
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const DEFAULT_API = "https://gymgate-api-dev.mateuszciolkowski.pl";
const DAY = 86_400_000;
/** Small enough to finish well below the server's 30 s limit on a remote database. */
const BATCH = 40;
/** The server takes 60 pushes a minute from one user. */
const MIN_GAP_MS = 1_100;

export interface Op {
  opId: string;
  type: string;
  at: string;
  [field: string]: unknown;
}

/** A UUID that is always the same for one account and key. */
export function stableId(userId: string, key: string): string {
  const h = createHash("sha256").update(`gymgate-demo:${userId}:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** 0..1, always the same for one key. */
const chance = (key: string) => parseInt(createHash("sha256").update(key).digest("hex").slice(0, 8), 16) / 0xffffffff;

interface Lift {
  name: string;
  /** Working weight in the first week and the gain over the whole time; 0 = body weight. */
  from: number;
  gain: number;
  step: number;
  reps: number;
  sets: number;
}
const lift = (name: string, from: number, gain: number, step: number, reps: number, sets = 3): Lift => ({ name, from, gain, step, reps, sets });

const OWN_EXERCISES = [
  { name: "Wyciskanie na maszynie Hammer (demo)", muscles: ["UPPER_CHEST", "FRONT_DELTS"], primaryMuscles: ["UPPER_CHEST"], muscleGroups: ["CHEST"], equipment: "PLATE_LOADED" },
  { name: "Spacer z workiem (demo)", muscles: ["FULL_BODY"], primaryMuscles: ["FULL_BODY"], muscleGroups: ["FULL_BODY"], equipment: "FREE_WEIGHT" },
];

const DAYS: { name: string; lifts: Lift[] }[] = [
  {
    name: "Góra A",
    lifts: [
      lift("Wyciskanie sztangi na ławce płaskiej", 60, 32.5, 2.5, 6, 4),
      lift("Wiosłowanie na maszynie", 50, 30, 2.5, 9),
      lift("Wyciskanie hantli nad głowę", 16, 10, 2, 9),
      lift("Ściąganie drążka wyciągu górnego", 50, 22.5, 2.5, 10),
      lift("Uginanie sztangi łamanej", 25, 12.5, 2.5, 10),
      lift("Prostowanie ramion na wyciągu z liną", 20, 12.5, 2.5, 12),
    ],
  },
  {
    name: "Dół A",
    lifts: [
      lift("Przysiady ze sztangą na plecach", 70, 50, 2.5, 6, 4),
      lift("Martwy ciąg rumuński", 60, 45, 2.5, 8),
      lift("Prostowanie nóg na maszynie", 40, 25, 5, 12),
      lift("Uginanie nóg leżąc", 32.5, 17.5, 2.5, 11),
      lift("Wspięcia na palce stojąc", 60, 40, 5, 13),
      lift("Spięcia brzucha na wyciągu", 30, 20, 5, 14),
    ],
  },
  {
    name: "Góra B",
    lifts: [
      lift("Podciąganie na drążku nachwytem", 0, 10, 2.5, 7, 4),
      lift(OWN_EXERCISES[0]!.name, 40, 30, 5, 9),
      lift("Wiosłowanie na wyciągu dolnym", 45, 25, 5, 10),
      lift("Rozpiętki na maszynie", 35, 20, 5, 12),
      lift("Unoszenie hantli bokiem", 8, 6, 1, 14),
      lift("Uginanie hantli młotkowe", 12, 8, 2, 10),
      lift("Face pulls", 17.5, 12.5, 2.5, 15),
    ],
  },
  {
    name: "Dół B",
    lifts: [
      lift("Martwy ciąg klasyczny", 90, 65, 5, 5, 3),
      lift("Wypychanie nóg na suwnicy", 120, 100, 10, 10),
      lift("Wykroki z hantlami", 14, 12, 2, 10),
      lift("Uginanie nóg siedząc", 35, 20, 5, 11),
      lift("Wypychanie łydek na suwnicy", 80, 50, 10, 14),
      lift("Unoszenie nóg w zwisie", 0, 0, 1, 12),
    ],
  },
];
const HOME_PLAN = { name: "Dom, bez sprzętu", exercises: ["Pompki klasyczne", "Przysiady bułgarskie", "Glute bridge", "Deska (plank)", "Martwy robak (dead bug)"] };
const PLAN_NAME = "Góra/dół 4 dni";
const NOTES = ["Łokcie bliżej tułowia", "Następnym razem dołożyć", "Dłuższa przerwa pomogła", "Siedzisko na 4", "Czułem lewy bark, lżej na rozgrzewce", "Pełny zakres, wolno w dół"];
/** Monday, Tuesday, Thursday, Saturday. */
const WEEKDAYS = [0, 1, 3, 5];

export interface DemoInput {
  userId: string;
  /** Name -> id of the exercises the account can see. */
  exerciseIds: ReadonlyMap<string, string>;
  now: Date;
  weeks: number;
}

/** Everything to send, in order. Pure: the same input gives the same operations. */
export function demoOps({ userId, exerciseIds, now, weeks }: DemoInput): Op[] {
  const ops: Op[] = [];
  const id = (key: string) => stableId(userId, key);
  const add = (key: string, type: string, at: number, fields: Record<string, unknown>) =>
    ops.push({ opId: id(`op:${key}`), type, at: new Date(Math.min(at, now.getTime())).toISOString(), ...fields });
  const exercise = (name: string) => {
    const own = OWN_EXERCISES.some((e) => e.name === name);
    const found = own ? id(`exercise:${name}`) : exerciseIds.get(name);
    if (!found) throw new Error(`Exercise "${name}" is not in this database`);
    return found;
  };

  const dayNumber = Math.floor(now.getTime() / DAY);
  const thisMonday = (dayNumber - ((dayNumber + 3) % 7)) * DAY;
  const start = thisMonday - (weeks - 1) * 7 * DAY;
  const before = start - DAY;

  for (const e of OWN_EXERCISES) add(`exercise:${e.name}`, "exercise.create", before, { id: id(`exercise:${e.name}`), ...e });
  const gyms = [
    { key: "main", name: "Siłownia Centrum (demo)", city: "Kraków" },
    { key: "second", name: "Siłownia przy pracy (demo)", city: "Kraków" },
  ];
  for (const { key, ...gym } of gyms) add(`gym:${key}`, "gym.create", before, { id: id(`gym:${key}`), ...gym });
  add("machine:row", "gymMachine.create", before, { id: id("machine:row"), gymId: id("gym:main"), name: "Niebieska przy oknie" });
  add("default-gym", "profile.setDefaultGym", before, { id: userId, gymId: id("gym:main") });

  const programId = id("program");
  DAYS.forEach((day, dayOrder) => {
    const exerciseIdsOfDay = day.lifts.map((l) => exercise(l.name));
    add(`plan:${dayOrder}`, "plan.create", before, {
      id: id(`plan:${dayOrder}`),
      name: `${PLAN_NAME} - ${day.name}`,
      shortName: day.name,
      exerciseIds: exerciseIdsOfDay,
      ...(dayOrder === 0 && {
        alternatives: { [exerciseIdsOfDay[0]!]: [exercise("Wyciskanie hantli na ławce płaskiej")] },
        supersetGroups: { [exerciseIdsOfDay[4]!]: "arms", [exerciseIdsOfDay[5]!]: "arms" },
      }),
      programId,
      programName: PLAN_NAME,
      dayName: day.name,
      dayOrder,
      audience: "MALE",
    });
    add(`plan-favorite:${dayOrder}`, "plan.favorite", before, { id: id(`plan:${dayOrder}`) });
  });
  add("plan:home", "plan.create", before, { id: id("plan:home"), name: HOME_PLAN.name, exerciseIds: HOME_PLAN.exercises.map(exercise) });
  add("active-plan", "profile.setActivePlan", before, { id: userId, planKey: programId });
  const firstWeek = Math.floor((start / DAY + 3) / 7);
  const goals = [{ week: firstWeek, goal: 3 }, ...(weeks > 30 ? [{ week: firstWeek + 30, goal: 4 }] : [])];
  add("goals", "profile.setWeeklyGoals", before, { id: userId, weeklyGoals: goals });

  let session = 0;
  for (let week = 0; week < weeks; week += 1) {
    const monday = start + week * 7 * DAY;
    // The dates name everything, so the same week is the same on another day of running the script.
    const weekKey = new Date(monday).toISOString().slice(0, 10);
    const ago = weeks - 1 - week;
    const holiday = ago === 20 || ago === 21 || ago === 58;
    const deload = ago % 9 === 8;
    const progress = weeks === 1 ? 1 : week / (weeks - 1);

    // Weight in the morning, three times a week: slowly up with a cut in the last quarter.
    for (const d of [0, 2, 5]) {
      const at = monday + d * DAY + 6 * 3_600_000;
      if (at > now.getTime()) continue;
      const trend = progress < 0.75 ? 78 + 6 * (progress / 0.75) : 84 - 3 * ((progress - 0.75) / 0.25);
      const date = new Date(at).toISOString().slice(0, 10);
      add(`weight:${date}`, "profile.setBodyWeight", at, { id: userId, date, kg: Math.round((trend + chance(date) - 0.5) * 10) / 10 });
    }

    WEEKDAYS.forEach((weekday, slot) => {
      const key = `${weekKey}:${slot}`;
      const date = monday + weekday * DAY + (15 + Math.floor(chance(`hour:${key}`) * 3)) * 3_600_000;
      const skipped = holiday || (slot === 3 && chance(`skip:${key}`) < 0.35);
      if (skipped || date + 2 * 3_600_000 > now.getTime()) return;
      const dayIndex = session % DAYS.length;
      session += 1;
      const day = DAYS[dayIndex]!;
      const second = chance(`gym:${key}`) < 0.15;
      const workoutId = id(`workout:${key}`);
      let clock = date;
      add(`create:${key}`, "workout.create", clock, {
        id: workoutId,
        workoutDate: new Date(date).toISOString(),
        // The server refuses a start older than 30 days; the date above is what history shows.
        startedAt: new Date(Math.max(date, now.getTime() - 29 * DAY)).toISOString(),
        workoutName: day.name,
        gymId: id(second ? "gym:second" : "gym:main"),
        workoutPlanId: id(`plan:${dayIndex}`),
        workoutPlanVersion: 1,
      });
      day.lifts.forEach((l, i) => {
        const itemId = id(`item:${key}:${i}`);
        clock += 2 * 60_000;
        add(`item:${key}:${i}`, "item.add", clock, {
          id: itemId,
          workoutId,
          exerciseId: exercise(l.name),
          orderInWorkout: i + 1,
          ...(l.name === "Wiosłowanie na maszynie" && !second && { gymMachineId: id("machine:row") }),
          ...(dayIndex === 0 && i >= 4 && { supersetGroup: `arms-${weekKey}` }),
        });
        const form = chance(`form:${key}:${i}`);
        // Good and bad days: mostly on the line, sometimes a step back, lighter in a deload week.
        const target = (l.from + l.gain * progress) * (deload ? 0.85 : form < 0.12 ? 0.94 : 1);
        const top = Math.max(0, Math.round(target / l.step) * l.step);
        for (let s = 0; s < l.sets; s += 1) {
          clock += 150_000;
          const warmUp = s === 0 && l.sets === 4;
          add(`set:${key}:${i}:${s}`, "set.add", clock, {
            id: id(`set:${key}:${i}:${s}`),
            itemId,
            setNumber: s + 1,
            weight: warmUp ? Math.round((top * 0.8) / l.step) * l.step : top,
            repetitions: Math.max(1, l.reps + (warmUp ? 2 : 0) - (s > 1 ? s - 1 : 0) + Math.round(chance(`reps:${key}:${i}:${s}`) * 2 - 0.6)),
          });
        }
        const note = chance(`note:${key}:${i}`);
        if (note < 0.08) add(`note:${key}:${i}`, "item.update", (clock += 5_000), { id: itemId, notes: NOTES[Math.floor((note / 0.08) * NOTES.length) % NOTES.length] });
      });
      clock += 60_000;
      add(`complete:${key}`, "workout.complete", clock, { id: workoutId, durationSeconds: Math.round((clock - date) / 1000) });
    });
  }
  return ops;
}

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function main() {
  const email = arg("email");
  const password = process.env.GYMGATE_PASSWORD;
  const api = (arg("api") ?? DEFAULT_API).replace(/\/$/, "");
  const weeks = Number(arg("weeks") ?? 78);
  if (!email || !password) throw new Error("Usage: GYMGATE_PASSWORD='…' npx tsx scripts/seed-demo-account.ts --email <account> [--api <url>] [--weeks 78]");
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 200) throw new Error("--weeks must be a whole number from 1 to 200");

  let token = "";
  const call = async (method: string, path: string, body?: unknown) => {
    for (let attempt = 1; ; attempt += 1) {
      const res = await fetch(`${api}/api${path}`, {
        method,
        headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      }).catch((e: unknown) => e as Error);
      if (!(res instanceof Error) && res.ok) return ((await res.json()) as { data: any }).data;
      const status = res instanceof Error ? res.message : res.status;
      // Operations are idempotent, so sending the same batch again is safe. A refused sign-in is not repeated.
      const temporary = res instanceof Error || res.status === 429 || res.status >= 500;
      if (path.startsWith("/auth/login") || !temporary || attempt === 5) throw new Error(`${method} ${path}: ${status} ${res instanceof Error ? "" : (await res.text()).slice(0, 300)}`);
      await wait(attempt * 10_000);
    }
  };

  const login = await call("POST", "/auth/login", { email, password });
  token = login.token;
  const me = await call("GET", "/auth/me");
  if (me.isAdmin) throw new Error("Refused: an admin account");
  const exercises: { id: string; name: string; creatorUserId: string | null }[] = await call("GET", "/exercises");
  const builtin = new Map(exercises.filter((e) => e.creatorUserId !== me.id).map((e) => [e.name, e.id]));
  const ops = demoOps({ userId: me.id, exerciseIds: builtin, now: new Date(), weeks });

  // A real person's account must never be mixed with made-up training.
  const mine = new Set(ops.filter((o) => o.type === "gym.create").map((o) => o.id));
  const workouts: { gymId?: string | null }[] = await call("GET", "/workouts");
  const foreign = workouts.filter((w) => !w.gymId || !mine.has(w.gymId)).length;
  if (foreign > 0) throw new Error(`Refused: the account has ${foreign} workouts this script did not make`);

  console.log(`${ops.length} operations, ${ops.filter((o) => o.type === "workout.create").length} workouts, to ${api}`);
  const count: Record<string, number> = {};
  for (let i = 0; i < ops.length; i += BATCH) {
    const began = Date.now();
    const { results } = await call("POST", "/sync/push", { deviceId: "demo-seed", ops: ops.slice(i, i + BATCH) });
    for (const r of results as { opId: string; status: string; code?: string; error?: string }[]) {
      count[r.status] = (count[r.status] ?? 0) + 1;
      if (r.status === "rejected") throw new Error(`Rejected ${ops.find((o) => o.opId === r.opId)?.type}: ${r.code} ${r.error}`);
    }
    if ((i / BATCH) % 10 === 0) console.log(`${Math.min(i + BATCH, ops.length)} / ${ops.length}`);
    await wait(Math.max(0, MIN_GAP_MS - (Date.now() - began)));
  }
  console.log("✅ Done:", count);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e: unknown) => {
    console.error("❌", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
}
