import { createHash } from "node:crypto";
import type { PlanAudience } from "@prisma/client";
import { db } from "../src/config/txContext.js";
import { PlanRepository } from "../src/modules/plan/plan.repository.js";

const planRepository = new PlanRepository();

interface PlanProgram {
  /** `programName` of the plan; its days are the rows "<name> - <day>". */
  name: string;
  audience: PlanAudience;
  days: { name: string; shortName: string; exercises: string[] }[];
}

/**
 * Single source of truth for the built-in plans ("Gotowe"): three for men and three for women.
 * Every exercise must exist already (builtinExercises.json). Installed app builds find the starter plan by the names
 * "FBW Mężczyzna - Trening A" and "FBW Kobieta - Trening A", so those stay.
 */
export const planPrograms: PlanProgram[] = [
  {
    name: "FBW Mężczyzna",
    audience: "MALE",
    days: [
      {
        name: "Trening A",
        shortName: "FBW Trening A",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Wyciskanie sztangi na ławce płaskiej",
          "Wiosłowanie na wyciągu dolnym",
          "Unoszenie hantli bokiem",
          "Uginanie hantli naprzemiennie",
          "Prostowanie ramion na wyciągu z liną",
          "Spięcia brzucha na wyciągu",
        ],
      },
      {
        name: "Trening B",
        shortName: "FBW Trening B",
        exercises: [
          "Martwy ciąg rumuński",
          "Wyciskanie hantli nad głowę",
          "Ściąganie drążka wyciągu górnego",
          "Wypychanie nóg na suwnicy",
          "Face pulls",
          "Wspięcia na palce stojąc",
          "Plank",
        ],
      },
      {
        name: "Trening C",
        shortName: "FBW Trening C",
        exercises: [
          "Przysiady bułgarskie",
          "Wyciskanie hantli na ławce skośnej",
          "Wiosłowanie hantlem",
          "Uginanie nóg leżąc",
          "Unoszenie hantli bokiem",
          "Uginanie hantli młotkowe",
          "Dead bug",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Mężczyzna",
    audience: "MALE",
    days: [
      {
        name: "Góra A",
        shortName: "Góra A",
        exercises: [
          "Wyciskanie sztangi na ławce płaskiej",
          "Wiosłowanie na maszynie",
          "Wyciskanie hantli nad głowę",
          "Ściąganie drążka wyciągu górnego",
          "Unoszenie hantli bokiem",
          "Uginanie sztangi łamanej",
          "Prostowanie ramion na wyciągu z liną",
        ],
      },
      {
        name: "Dół A",
        shortName: "Dół A",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg rumuński",
          "Prostowanie nóg na maszynie",
          "Uginanie nóg leżąc",
          "Wspięcia na palce stojąc",
          "Spięcia brzucha na wyciągu",
        ],
      },
      {
        name: "Góra B",
        shortName: "Góra B",
        exercises: [
          "Podciąganie na drążku nachwytem",
          "Wyciskanie hantli na ławce skośnej",
          "Wiosłowanie na wyciągu dolnym",
          "Rozpiętki na maszynie",
          "Face pulls",
          "Uginanie hantli młotkowe",
          "Francuskie wyciskanie hantli nad głowę",
        ],
      },
      {
        name: "Dół B",
        shortName: "Dół B",
        exercises: [
          "Martwy ciąg klasyczny",
          "Wypychanie nóg na suwnicy",
          "Wykroki z hantlami",
          "Uginanie nóg siedząc",
          "Wypychanie łydek na suwnicy",
          "Unoszenie nóg w zwisie",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Mężczyzna",
    audience: "MALE",
    days: [
      {
        name: "Push",
        shortName: "Push",
        exercises: [
          "Wyciskanie sztangi na ławce płaskiej",
          "Wyciskanie hantli na ławce skośnej",
          "Wyciskanie hantli nad głowę",
          "Rozpiętki na maszynie",
          "Unoszenie hantli bokiem",
          "Prostowanie ramion na wyciągu z liną",
        ],
      },
      {
        name: "Pull",
        shortName: "Pull",
        exercises: [
          "Podciąganie na drążku nachwytem",
          "Wiosłowanie hantlem",
          "Ściąganie drążka wyciągu wąskim chwytem",
          "Face pulls",
          "Uginanie sztangi łamanej",
          "Uginanie hantli młotkowe",
          "Plank",
        ],
      },
      {
        name: "Legs",
        shortName: "Legs",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg rumuński",
          "Wypychanie nóg na suwnicy",
          "Uginanie nóg leżąc",
          "Wspięcia na palce stojąc",
          "Unoszenie nóg w zwisie",
        ],
      },
    ],
  },
  {
    name: "FBW Kobieta",
    audience: "FEMALE",
    days: [
      {
        name: "Trening A",
        shortName: "FBW Trening A",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Wyciskanie hantli na ławce płaskiej",
          "Wiosłowanie na wyciągu dolnym",
          "Hip thrust ze sztangą",
          "Unoszenie hantli bokiem",
          "Face pulls",
          "Spięcia brzucha na wyciągu",
        ],
      },
      {
        name: "Trening B",
        shortName: "FBW Trening B",
        exercises: [
          "Martwy ciąg rumuński",
          "Wyciskanie hantli nad głowę",
          "Ściąganie drążka wyciągu górnego",
          "Wykroki z hantlami",
          "Odwodzenie nogi na maszynie",
          "Wspięcia na palce stojąc",
          "Plank",
        ],
      },
      {
        name: "Trening C",
        shortName: "FBW Trening C",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Wyciskanie hantli na ławce skośnej",
          "Wiosłowanie hantlem",
          "Glute bridge",
          "Uginanie nóg siedząc",
          "Prostowanie ramion na wyciągu z liną",
          "Dead bug",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Kobieta",
    audience: "FEMALE",
    days: [
      {
        name: "Dół A",
        shortName: "Dół A",
        exercises: [
          "Hip thrust ze sztangą",
          "Przysiady bułgarskie",
          "Martwy ciąg rumuński",
          "Odwodzenie nogi na maszynie",
          "Wspięcia na palce stojąc",
          "Spięcia brzucha na wyciągu",
        ],
      },
      {
        name: "Góra A",
        shortName: "Góra A",
        exercises: [
          "Ściąganie drążka wyciągu górnego",
          "Wyciskanie hantli na ławce płaskiej",
          "Wiosłowanie na maszynie",
          "Unoszenie hantli bokiem",
          "Uginanie hantli naprzemiennie",
          "Prostowanie ramion na wyciągu z liną",
        ],
      },
      {
        name: "Dół B",
        shortName: "Dół B",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Wypychanie nóg na suwnicy",
          "Uginanie nóg leżąc",
          "Kickback na wyciągu",
          "Wypychanie łydek na suwnicy",
          "Plank boczny",
        ],
      },
      {
        name: "Góra B",
        shortName: "Góra B",
        exercises: [
          "Wyciskanie hantli nad głowę",
          "Podciąganie na maszynie",
          "Wyciskanie hantli na ławce skośnej",
          "Wiosłowanie na wyciągu dolnym",
          "Face pulls",
          "Uginanie hantli młotkowe",
          "Dead bug",
        ],
      },
    ],
  },
  {
    name: "Pośladki i całe ciało Kobieta",
    audience: "FEMALE",
    days: [
      {
        name: "Dzień 1",
        shortName: "Pośladki Dzień 1",
        exercises: [
          "Hip thrust ze sztangą",
          "Przysiady bułgarskie",
          "Wyciskanie hantli na ławce skośnej",
          "Ściąganie drążka wyciągu górnego",
          "Odwodzenie nogi na maszynie",
          "Wspięcia na palce stojąc",
          "Nożyce",
        ],
      },
      {
        name: "Dzień 2",
        shortName: "Pośladki Dzień 2",
        exercises: [
          "Martwy ciąg rumuński",
          "Step up",
          "Wiosłowanie hantlem",
          "Wyciskanie hantli nad głowę",
          "Face pulls",
          "Kickback na wyciągu",
          "Plank",
        ],
      },
      {
        name: "Dzień 3",
        shortName: "Pośladki Dzień 3",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Glute bridge",
          "Uginanie nóg siedząc",
          "Wiosłowanie na wyciągu dolnym",
          "Wyciskanie hantli na ławce płaskiej",
          "Unoszenie hantli bokiem",
          "Spięcia brzucha na wyciągu",
        ],
      },
    ],
  },
];

/** The day rows of all plans, in order. Same programId rule as migration 20261220150000_add_plan_days (md5 of the name read as a UUID). */
export const builtinDays = planPrograms.flatMap((program) => {
  const hex = createHash("md5").update(`gymgate-builtin-program:${program.name}`).digest("hex");
  const programId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return program.days.map((day, dayOrder) => ({
    name: `${program.name} - ${day.name}`,
    shortName: day.shortName,
    audience: program.audience,
    programId,
    programName: program.name,
    dayName: day.name,
    dayOrder,
    exercises: day.exercises,
  }));
});

/** Ids of the built-in exercises used by the plans, by name; throws when one is missing. */
export async function planExerciseIds(): Promise<Map<string, string>> {
  const names = [...new Set(builtinDays.flatMap((d) => d.exercises))];
  const rows = await db().exercise.findMany({
    where: { name: { in: names }, OR: [{ creatorUserId: null }, { creatorUserId: "1" }] },
    select: { id: true, name: true },
  });
  const byName = new Map(rows.map((r) => [r.name, r.id]));
  const missing = names.filter((n) => !byName.has(n));
  if (missing.length > 0) throw new Error(`Missing exercises required by built-in plans: ${missing.join(", ")}`);
  return byName;
}

/**
 * Adds the built-in plan days that are missing. It never deletes or changes a plan: workouts hang on the rows, and a
 * deleted plan cuts them off (`onDelete: SetNull`).
 */
export async function seedWorkoutPlans() {
  console.log("🌱 Seeding built-in workout plans...");
  const idByName = await planExerciseIds();
  const existing = await db().workoutPlan.findMany({ where: { creatorUserId: null }, select: { name: true } });
  const existingNames = new Set(existing.map((p) => p.name));

  for (const { exercises, ...day } of builtinDays) {
    if (existingNames.has(day.name)) {
      console.log(`✓ Built-in plan already there: ${day.name}`);
      continue;
    }
    await planRepository.create({
      ...day,
      creatorUserId: null,
      isPublic: true,
      exerciseIds: exercises.map((name) => idByName.get(name)!),
    });
    console.log(`✓ Created built-in plan: ${day.name}`);
  }
}
