import { createHash } from "node:crypto";
import type { PlanAudience } from "@prisma/client";
import { db } from "../src/config/txContext.js";
import { PlanRepository } from "../src/modules/plan/plan.repository.js";

const planRepository = new PlanRepository();

interface PlanDay {
  name: string;
  shortName: string;
  exercises: string[];
}

interface PlanProgram {
  /** `programName` of the plan; its days are the rows "<name> - <day>". */
  name: string;
  audience: PlanAudience;
  days: PlanDay[];
}

/**
 * The built-in plans ("Gotowe"): three for men and four for women.
 * Every exercise must exist already (builtinExercises.json). Installed app builds find the starter plan by the names
 * "FBW Mężczyzna - Trening A" and "FBW Kobieta - Trening A", so those stay.
 */
const basePrograms: PlanProgram[] = [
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
          "Deska (plank)",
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
          "Martwy robak (dead bug)",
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
          "Deska (plank)",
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
          "Deska (plank)",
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
          "Martwy robak (dead bug)",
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
          "Deska bokiem (side plank)",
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
          "Martwy robak (dead bug)",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Kobieta",
    audience: "FEMALE",
    days: [
      {
        name: "Push",
        shortName: "Push",
        exercises: [
          "Wyciskanie hantli na ławce płaskiej",
          "Wyciskanie hantli nad głowę",
          "Rozpiętki na maszynie",
          "Unoszenie hantli bokiem",
          "Prostowanie ramion na wyciągu z liną",
          "Deska (plank)",
        ],
      },
      {
        name: "Pull",
        shortName: "Pull",
        exercises: [
          "Ściąganie drążka wyciągu górnego",
          "Wiosłowanie na wyciągu dolnym",
          "Wiosłowanie hantlem",
          "Face pulls",
          "Uginanie hantli naprzemiennie",
          "Martwy robak (dead bug)",
        ],
      },
      {
        name: "Legs",
        shortName: "Legs",
        exercises: [
          "Hip thrust ze sztangą",
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg rumuński",
          "Odwodzenie nogi na maszynie",
          "Wspięcia na palce stojąc",
          "Spięcia brzucha na wyciągu",
        ],
      },
    ],
  },
  {
    name: "Dół Kobieta",
    audience: "FEMALE",
    days: [
      {
        name: "Dzień 1",
        shortName: "Dół Dzień 1",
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
        shortName: "Dół Dzień 2",
        exercises: [
          "Martwy ciąg rumuński",
          "Step up",
          "Wiosłowanie hantlem",
          "Wyciskanie hantli nad głowę",
          "Face pulls",
          "Kickback na wyciągu",
          "Deska (plank)",
        ],
      },
      {
        name: "Dzień 3",
        shortName: "Dół Dzień 3",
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

/** A day of a base plan, also used by its variants. */
function baseDay(program: string, day: string): PlanDay {
  const found = basePrograms.find((p) => p.name === program)?.days.find((d) => d.name === day);
  if (!found) throw new Error(`No day "${day}" in the plan "${program}"`);
  return found;
}

/**
 * The same plans for another number of days a week (#577, ADR 113). The clients put "<base name> <n> dni" into one card
 * with its base plan, so a variant is named exactly so and has n days.
 */
const variantPrograms: PlanProgram[] = [
  {
    name: "FBW Mężczyzna 2 dni",
    audience: "MALE",
    days: [
      {
        name: "Trening A",
        shortName: "FBW Trening A",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Wyciskanie sztangi na ławce płaskiej",
          "Wiosłowanie na wyciągu dolnym",
          "Uginanie nóg leżąc",
          "Unoszenie hantli bokiem",
          "Prostowanie ramion na wyciągu z liną",
          "Spięcia brzucha na wyciągu",
        ],
      },
      {
        name: "Trening B",
        shortName: "FBW Trening B",
        exercises: [
          "Martwy ciąg rumuński",
          "Wyciskanie hantli na ławce skośnej",
          "Ściąganie drążka wyciągu górnego",
          "Wypychanie nóg na suwnicy",
          "Wyciskanie hantli nad głowę",
          "Uginanie hantli naprzemiennie",
          "Wspięcia na palce stojąc",
          "Deska (plank)",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Mężczyzna 2 dni",
    audience: "MALE",
    days: [
      { ...baseDay("Góra/dół Mężczyzna", "Góra A"), name: "Góra", shortName: "Góra" },
      {
        name: "Dół",
        shortName: "Dół",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg rumuński",
          "Wypychanie nóg na suwnicy",
          "Uginanie nóg leżąc",
          "Wspięcia na palce stojąc",
          "Spięcia brzucha na wyciągu",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Mężczyzna 3 dni",
    audience: "MALE",
    days: [
      { ...baseDay("Góra/dół Mężczyzna", "Góra A"), name: "Góra", shortName: "Góra" },
      { ...baseDay("Góra/dół Mężczyzna", "Dół A"), name: "Dół", shortName: "Dół" },
      {
        name: "Całe ciało",
        shortName: "Całe ciało",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Wyciskanie hantli na ławce skośnej",
          "Podciąganie na drążku nachwytem",
          "Uginanie nóg siedząc",
          "Face pulls",
          "Uginanie hantli młotkowe",
          "Unoszenie nóg w zwisie",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Mężczyzna 6 dni",
    audience: "MALE",
    days: [
      { ...baseDay("Push-pull-legs Mężczyzna", "Push"), name: "Push A", shortName: "Push A" },
      { ...baseDay("Push-pull-legs Mężczyzna", "Pull"), name: "Pull A", shortName: "Pull A" },
      { ...baseDay("Push-pull-legs Mężczyzna", "Legs"), name: "Legs A", shortName: "Legs A" },
      {
        name: "Push B",
        shortName: "Push B",
        exercises: [
          "Wyciskanie sztangi nad głowę (OHP)",
          "Wyciskanie sztangi na ławce skośnej",
          "Dipy na poręczach",
          "Krzyżowanie linek wyciągu",
          "Unoszenie bokiem na wyciągu",
          "Francuskie wyciskanie hantli nad głowę",
        ],
      },
      {
        name: "Pull B",
        shortName: "Pull B",
        exercises: [
          "Wiosłowanie sztangą",
          "Ściąganie drążka wyciągu górnego",
          "Wiosłowanie na wyciągu dolnym",
          "Rozpiętki odwrotne na maszynie",
          "Uginanie hantli na ławce skośnej",
          "Uginanie na modlitewniku",
          "Martwy robak (dead bug)",
        ],
      },
      {
        name: "Legs B",
        shortName: "Legs B",
        exercises: [
          "Martwy ciąg klasyczny",
          "Hack przysiad",
          "Wykroki z hantlami",
          "Uginanie nóg siedząc",
          "Wspięcia na palce siedząc",
          "Spięcia brzucha na wyciągu",
        ],
      },
    ],
  },
  {
    name: "FBW Kobieta 2 dni",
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
          "Uginanie nóg siedząc",
          "Unoszenie hantli bokiem",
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
          "Prostowanie ramion na wyciągu z liną",
          "Wspięcia na palce stojąc",
          "Deska (plank)",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Kobieta 2 dni",
    audience: "FEMALE",
    days: [
      {
        name: "Dół",
        shortName: "Dół",
        exercises: [
          "Hip thrust ze sztangą",
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg rumuński",
          "Odwodzenie nogi na maszynie",
          "Wspięcia na palce stojąc",
          "Spięcia brzucha na wyciągu",
        ],
      },
      {
        name: "Góra",
        shortName: "Góra",
        exercises: [
          "Ściąganie drążka wyciągu górnego",
          "Wyciskanie hantli na ławce płaskiej",
          "Wiosłowanie na maszynie",
          "Wyciskanie hantli nad głowę",
          "Unoszenie hantli bokiem",
          "Uginanie hantli naprzemiennie",
          "Prostowanie ramion na wyciągu z liną",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Kobieta 3 dni",
    audience: "FEMALE",
    days: [
      { ...baseDay("Góra/dół Kobieta", "Dół A"), name: "Dół", shortName: "Dół" },
      { ...baseDay("Góra/dół Kobieta", "Góra A"), name: "Góra", shortName: "Góra" },
      {
        name: "Całe ciało",
        shortName: "Całe ciało",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Wyciskanie hantli na ławce skośnej",
          "Wiosłowanie na wyciągu dolnym",
          "Kickback na wyciągu",
          "Uginanie nóg siedząc",
          "Face pulls",
          "Martwy robak (dead bug)",
        ],
      },
    ],
  },
  {
    name: "Dół Kobieta 2 dni",
    audience: "FEMALE",
    days: [
      baseDay("Dół Kobieta", "Dzień 1"),
      {
        name: "Dzień 2",
        shortName: "Dół Dzień 2",
        exercises: [
          "Martwy ciąg rumuński",
          "Wypychanie nóg na suwnicy",
          "Wiosłowanie hantlem",
          "Wyciskanie hantli nad głowę",
          "Glute bridge",
          "Kickback na wyciągu",
          "Deska (plank)",
        ],
      },
    ],
  },
  {
    name: "Dół Kobieta 4 dni",
    audience: "FEMALE",
    days: [
      baseDay("Dół Kobieta", "Dzień 1"),
      baseDay("Dół Kobieta", "Dzień 2"),
      baseDay("Dół Kobieta", "Dzień 3"),
      {
        name: "Dzień 4",
        shortName: "Dół Dzień 4",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg jednonóż",
          "Podciąganie na maszynie",
          "Odwodzenie nogi na maszynie",
          "Prostowanie ramion na wyciągu z liną",
          "Wspięcia na palce siedząc",
          "Martwy robak (dead bug)",
        ],
      },
    ],
  },
  {
    name: "FBW Mężczyzna 4 dni",
    audience: "MALE",
    days: [
      baseDay("FBW Mężczyzna", "Trening A"),
      baseDay("FBW Mężczyzna", "Trening B"),
      baseDay("FBW Mężczyzna", "Trening C"),
      {
        name: "Trening D",
        shortName: "FBW Trening D",
        exercises: [
          "Hack przysiad",
          "Wyciskanie nad głowę na maszynie",
          "Podciąganie na maszynie",
          "Rozpiętki na maszynie",
          "Uginanie nóg siedząc",
          "Uginanie na modlitewniku",
          "Unoszenie kolan w zwisie",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Mężczyzna 5 dni",
    audience: "MALE",
    days: [
      baseDay("Góra/dół Mężczyzna", "Góra A"),
      baseDay("Góra/dół Mężczyzna", "Dół A"),
      baseDay("Góra/dół Mężczyzna", "Góra B"),
      baseDay("Góra/dół Mężczyzna", "Dół B"),
      {
        name: "Całe ciało",
        shortName: "Całe ciało",
        exercises: [
          "Hack przysiad",
          "Wyciskanie hantli na ławce płaskiej",
          "Wiosłowanie na maszynie",
          "Wyciskanie nad głowę na maszynie",
          "Uginanie nóg siedząc",
          "Unoszenie bokiem na wyciągu",
          "Spięcia brzucha na wyciągu",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Mężczyzna 4 dni",
    audience: "MALE",
    days: [
      baseDay("Push-pull-legs Mężczyzna", "Push"),
      baseDay("Push-pull-legs Mężczyzna", "Pull"),
      baseDay("Push-pull-legs Mężczyzna", "Legs"),
      {
        name: "Całe ciało",
        shortName: "Całe ciało",
        exercises: [
          "Hack przysiad",
          "Wyciskanie hantli na ławce płaskiej",
          "Wiosłowanie na maszynie",
          "Wyciskanie nad głowę na maszynie",
          "Uginanie nóg siedząc",
          "Unoszenie bokiem na wyciągu",
          "Spięcia brzucha na wyciągu",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Mężczyzna 5 dni",
    audience: "MALE",
    days: [
      baseDay("Push-pull-legs Mężczyzna", "Push"),
      baseDay("Push-pull-legs Mężczyzna", "Pull"),
      baseDay("Push-pull-legs Mężczyzna", "Legs"),
      { ...baseDay("Góra/dół Mężczyzna", "Góra B"), name: "Góra", shortName: "Góra" },
      { ...baseDay("Góra/dół Mężczyzna", "Dół B"), name: "Dół", shortName: "Dół" },
    ],
  },
  {
    name: "FBW Kobieta 4 dni",
    audience: "FEMALE",
    days: [
      baseDay("FBW Kobieta", "Trening A"),
      baseDay("FBW Kobieta", "Trening B"),
      baseDay("FBW Kobieta", "Trening C"),
      {
        name: "Trening D",
        shortName: "FBW Trening D",
        exercises: [
          "Przysiady bułgarskie",
          "Rozpiętki na maszynie",
          "Podciąganie na maszynie",
          "Uginanie nóg leżąc",
          "Odwodzenie nogi na maszynie",
          "Unoszenie bokiem na wyciągu",
          "Deska bokiem (side plank)",
        ],
      },
    ],
  },
  {
    name: "Góra/dół Kobieta 5 dni",
    audience: "FEMALE",
    days: [
      baseDay("Góra/dół Kobieta", "Dół A"),
      baseDay("Góra/dół Kobieta", "Góra A"),
      baseDay("Góra/dół Kobieta", "Dół B"),
      baseDay("Góra/dół Kobieta", "Góra B"),
      {
        name: "Całe ciało",
        shortName: "Całe ciało",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Wyciskanie hantli na ławce skośnej",
          "Wiosłowanie na wyciągu dolnym",
          "Kickback na wyciągu",
          "Uginanie nóg siedząc",
          "Face pulls",
          "Martwy robak (dead bug)",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Kobieta 4 dni",
    audience: "FEMALE",
    days: [
      { ...baseDay("Push-pull-legs Kobieta", "Legs"), name: "Legs A", shortName: "Legs A" },
      baseDay("Push-pull-legs Kobieta", "Push"),
      baseDay("Push-pull-legs Kobieta", "Pull"),
      {
        name: "Legs B",
        shortName: "Legs B",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Przysiady bułgarskie",
          "Uginanie nóg siedząc",
          "Kickback na wyciągu",
          "Wypychanie łydek na suwnicy",
          "Unoszenie kolan w podporze",
        ],
      },
    ],
  },
  {
    name: "Push-pull-legs Kobieta 5 dni",
    audience: "FEMALE",
    days: [
      { ...baseDay("Push-pull-legs Kobieta", "Legs"), name: "Legs A", shortName: "Legs A" },
      baseDay("Push-pull-legs Kobieta", "Push"),
      baseDay("Push-pull-legs Kobieta", "Pull"),
      {
        name: "Legs B",
        shortName: "Legs B",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Przysiady bułgarskie",
          "Uginanie nóg siedząc",
          "Kickback na wyciągu",
          "Wypychanie łydek na suwnicy",
          "Unoszenie kolan w podporze",
        ],
      },
      { ...baseDay("Góra/dół Kobieta", "Góra B"), name: "Góra", shortName: "Góra" },
    ],
  },
  {
    name: "Push-pull-legs Kobieta 6 dni",
    audience: "FEMALE",
    days: [
      { ...baseDay("Push-pull-legs Kobieta", "Push"), name: "Push A", shortName: "Push A" },
      { ...baseDay("Push-pull-legs Kobieta", "Pull"), name: "Pull A", shortName: "Pull A" },
      { ...baseDay("Push-pull-legs Kobieta", "Legs"), name: "Legs A", shortName: "Legs A" },
      {
        name: "Push B",
        shortName: "Push B",
        exercises: [
          "Wyciskanie hantli na ławce skośnej",
          "Wyciskanie nad głowę na maszynie",
          "Krzyżowanie linek wyciągu",
          "Unoszenie bokiem na wyciągu",
          "Francuskie wyciskanie hantli nad głowę",
          "Martwy robak (dead bug)",
        ],
      },
      {
        name: "Pull B",
        shortName: "Pull B",
        exercises: [
          "Podciąganie na maszynie",
          "Wiosłowanie na maszynie",
          "Ściąganie drążka wyciągu wąskim chwytem",
          "Rozpiętki odwrotne na maszynie",
          "Uginanie hantli młotkowe",
          "Deska bokiem (side plank)",
        ],
      },
      {
        name: "Legs B",
        shortName: "Legs B",
        exercises: [
          "Wypychanie nóg na suwnicy",
          "Przysiady bułgarskie",
          "Uginanie nóg siedząc",
          "Kickback na wyciągu",
          "Wypychanie łydek na suwnicy",
          "Unoszenie kolan w podporze",
        ],
      },
    ],
  },
  {
    name: "Dół Kobieta 5 dni",
    audience: "FEMALE",
    days: [
      baseDay("Dół Kobieta", "Dzień 1"),
      baseDay("Dół Kobieta", "Dzień 2"),
      baseDay("Dół Kobieta", "Dzień 3"),
      {
        name: "Dzień 4",
        shortName: "Dół Dzień 4",
        exercises: [
          "Przysiady ze sztangą na plecach",
          "Martwy ciąg jednonóż",
          "Podciąganie na maszynie",
          "Odwodzenie nogi na maszynie",
          "Prostowanie ramion na wyciągu z liną",
          "Wspięcia na palce siedząc",
          "Martwy robak (dead bug)",
        ],
      },
      {
        name: "Dzień 5",
        shortName: "Dół Dzień 5",
        exercises: [
          "Wykroki z hantlami",
          "Wznosy tułowia na ławce rzymskiej",
          "Ściąganie drążka wyciągu wąskim chwytem",
          "Rozpiętki na maszynie",
          "Kickback na wyciągu",
          "Unoszenie bokiem na wyciągu",
          "Unoszenie kolan w podporze",
        ],
      },
    ],
  },
];

/** Single source of truth for every built-in plan. */
export const planPrograms: PlanProgram[] = [...basePrograms, ...variantPrograms];

/** The day rows of all plans, in order. Same programId rule as migration 20261220150000_add_plan_days (md5 of the name read as a UUID). */
export const builtinDays = planPrograms.flatMap((program) => {
  // The plan had another name when its id was made (ADR 115); the id must stay.
  const idName = program.name.replace(/^Dół/, "Pośladki i całe ciało");
  const hex = createHash("md5").update(`gymgate-builtin-program:${idName}`).digest("hex");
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
