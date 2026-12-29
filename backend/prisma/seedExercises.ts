import prisma from "../src/config/database.js";
import { builtinEquipmentForName } from "../src/modules/exercise/builtinEquipment.js";
import { loadBuiltinSnapshot, type SnapshotExercise, type SnapshotPhoto } from "./builtinSnapshot.js";

/**
 * Single source of truth for all built-in exercises.
 * Run after the seed user (id "1") exists, since some exercises reference it.
 */
export const exercises = [
  // ── Klatka piersiowa ──────────────────────────────────────────────────────
  {
    name: "Wyciskanie sztangi na ławce płaskiej",
    muscleGroups: ["CHEST", "TRICEPS", "SHOULDERS"],
    description: "Podstawowe ćwiczenie na masę klatki piersiowej",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie hantli na ławce płaskiej",
    muscleGroups: ["CHEST", "TRICEPS", "SHOULDERS"],
    description: "Większy zakres ruchu niż ze sztangą",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie sztangi na ławce skośnej",
    muscleGroups: ["CHEST", "SHOULDERS", "TRICEPS"],
    description: "Górna część klatki piersiowej",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie hantli na ławce skośnej",
    muscleGroups: ["CHEST", "SHOULDERS", "TRICEPS"],
    description: "Izolacja górnej części klatki",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie na ławce skośnej głową w dół",
    muscleGroups: ["CHEST", "TRICEPS"],
    description: "Dolna część klatki piersiowej",
    creatorUserId: "1",
  },
  {
    name: "Rozpiętki hantlami na ławce płaskiej",
    muscleGroups: ["CHEST"],
    description: "Rozciąganie i izolacja klatki",
    creatorUserId: "1",
  },
  {
    name: "Rozpiętki hantlami na ławce skośnej",
    muscleGroups: ["CHEST"],
    description: "Górna część klatki - rozpiętki",
    creatorUserId: "1",
  },
  {
    name: "Pompki klasyczne",
    muscleGroups: ["CHEST", "TRICEPS", "SHOULDERS"],
    description: "Ćwiczenie z ciężarem własnego ciała",
    creatorUserId: "1",
  },
  {
    name: "Pompki diamentowe",
    muscleGroups: ["CHEST", "TRICEPS"],
    description: "Wariant pompek z naciskiem na triceps",
    creatorUserId: "1",
  },
  {
    name: "Krzyżowanie linek wyciągu",
    muscleGroups: ["CHEST"],
    description: "Ćwiczenie izolujące na linach",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie na maszynie",
    muscleGroups: ["CHEST", "TRICEPS"],
    description: "Bezpieczna alternatywa dla początkujących",
    creatorUserId: "1",
  },
  {
    name: "Rozpiętki na maszynie",
    muscleGroups: ["CHEST"],
    description: "Izolacja klatki na maszynie",
    creatorUserId: "1",
  },
  {
    name: "Pullover hantlem",
    muscleGroups: ["CHEST", "LATS"],
    description: "Rozciąganie klatki i grzbietu",
    creatorUserId: "1",
  },

  // ── Plecy ───────────────────────────────────────────────────────────────────
  {
    name: "Martwy ciąg klasyczny",
    muscleGroups: ["BACK", "HAMSTRINGS", "GLUTES", "LOWER_BACK", "TRAPS"],
    description: "Król ćwiczeń na plecy i całe ciało",
    creatorUserId: "1",
  },
  {
    name: "Martwy ciąg sumo",
    muscleGroups: ["BACK", "GLUTES", "QUADS", "ADDUCTORS"],
    description: "Wariant z szerszym rozstawieniem nóg",
    creatorUserId: "1",
  },
  {
    name: "Martwy ciąg rumuński",
    muscleGroups: ["HAMSTRINGS", "GLUTES", "LOWER_BACK"],
    description: "Tylna część nóg i dolne plecy",
    creatorUserId: "1",
  },
  {
    name: "Podciąganie na drążku nachwytem",
    muscleGroups: ["BACK", "LATS", "BICEPS"],
    description: "Najlepsze na szerokość pleców",
    creatorUserId: "1",
  },
  {
    name: "Podciąganie na drążku podchwytem",
    muscleGroups: ["BACK", "LATS", "BICEPS"],
    description: "Większy udział bicepsów",
    creatorUserId: "1",
  },
  {
    name: "Podciągnie na maszynie",
    muscleGroups: ["BACK", "LATS", "BICEPS"],
    description: "Podciąganie wspomagane na maszynie — ułatwiona wersja podciągania na drążku",
    creatorUserId: null,
  },
  {
    name: "Wiosłowanie hantlem",
    muscleGroups: ["BACK", "LATS", "MIDDLE_BACK"],
    description: "Jednostronne wiosłowanie z podporą",
    creatorUserId: "1",
  },
  {
    name: "Wiosłowanie focze hantlami na ławce skośnej",
    muscleGroups: ["BACK", "MIDDLE_BACK", "LATS"],
    description: "Seal row - leżąc na ławce skośnej",
    creatorUserId: "1",
  },
  {
    name: "Wiosłowanie T-bar",
    muscleGroups: ["BACK", "MIDDLE_BACK", "TRAPS"],
    description: "Stabilne wiosłowanie na masę",
    creatorUserId: "1",
  },
  {
    name: "Wiosłowanie na maszynie",
    muscleGroups: ["BACK", "MIDDLE_BACK", "LATS"],
    description: "Wiosłowanie na maszynie — kontrolowany ruch, bezpieczne dla kręgosłupa",
    creatorUserId: "1",
  },
  {
    name: "High row na maszynie",
    muscleGroups: ["BACK", "LATS", "MIDDLE_BACK", "SHOULDERS"],
    description: "Wiosłowanie na maszynie z wysoko ustawionymi uchwytami (typ Hammer Strength) — górna część pleców i tylna część barków",
    creatorUserId: null,
  },
  {
    name: "Ściąganie drążka wyciągu górnego",
    muscleGroups: ["BACK", "LATS", "BICEPS"],
    description: "Alternatywa dla podciągania",
    creatorUserId: "1",
  },
  {
    name: "Ściąganie drążka wyciągu wąskim chwytem",
    muscleGroups: ["BACK", "LATS", "BICEPS"],
    description: "Grubość dolnej części pleców",
    creatorUserId: "1",
  },
  {
    name: "Ściąganie na maszynie (lat pulldown)",
    muscleGroups: ["BACK", "LATS", "BICEPS"],
    description: "Maszyna dźwigniowa z osobnymi uchwytami, szeroki chwyt nachwytem",
    creatorUserId: "1",
  },
  {
    name: "Wiosłowanie na wyciągu dolnym",
    muscleGroups: ["BACK", "MIDDLE_BACK", "LATS"],
    description: "Kontrolowane wiosłowanie siedząc",
    creatorUserId: "1",
  },
  {
    name: "Wznosy barków (shrugs) ze sztangą",
    muscleGroups: ["TRAPS", "NECK"],
    description: "Izolacja górnej części trapezów",
    creatorUserId: "1",
  },
  {
    name: "Wznosy barków z hantlami",
    muscleGroups: ["TRAPS"],
    description: "Większy zakres ruchu niż ze sztangą",
    creatorUserId: "1",
  },
  {
    name: "Wznosy tułowia na ławce rzymskiej",
    muscleGroups: ["LOWER_BACK", "GLUTES", "HAMSTRINGS"],
    description: "Wzmocnienie dolnej części pleców na ławce rzymskiej",
    creatorUserId: "1",
  },
  {
    name: "Good morning",
    muscleGroups: ["LOWER_BACK", "HAMSTRINGS", "GLUTES"],
    description: "Pochylanie tułowia ze sztangą",
    creatorUserId: "1",
  },
  {
    name: "Face pulls",
    muscleGroups: ["SHOULDERS", "TRAPS", "MIDDLE_BACK"],
    description: "Tylne partie barków i górna część pleców",
    creatorUserId: "1",
  },

  // ── Barki ─────────────────────────────────────────────────────────────────
  {
    name: "Wyciskanie sztangi nad głowę (OHP)",
    muscleGroups: ["SHOULDERS", "TRICEPS"],
    description: "Podstawowe ćwiczenie na barki",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie hantli nad głowę",
    muscleGroups: ["SHOULDERS", "TRICEPS"],
    description: "Większy zakres ruchu",
    creatorUserId: "1",
  },
  {
    name: "Unoszenie hantli bokiem",
    muscleGroups: ["SHOULDERS"],
    description: "Izolacja środkowej części barków",
    creatorUserId: "1",
  },
  {
    name: "Unoszenie hantli w przód",
    muscleGroups: ["SHOULDERS"],
    description: "Przednia część barków",
    creatorUserId: "1",
  },
  {
    name: "Unoszenie hantli w opadzie",
    muscleGroups: ["SHOULDERS"],
    description: "Tylna część barków",
    creatorUserId: "1",
  },
  {
    name: "Unoszenie na linie bokiem",
    muscleGroups: ["SHOULDERS"],
    description: "Izolacja bocznej części barków",
    creatorUserId: "1",
  },
  {
    name: "Odwodzenie linki wyciągu jednorącz na tył barku",
    muscleGroups: ["SHOULDERS"],
    description: "Izolacja tylnej części barku - jednorącz na wyciągu",
    creatorUserId: "1",
  },
  {
    name: "Rozpiętki odwrotne na maszynie",
    muscleGroups: ["SHOULDERS"],
    description: "Tylna część barków na odwróconej maszynie do rozpietek (reverse pec deck)",
    creatorUserId: null,
  },

  // ── Biceps ──────────────────────────────────────────────────────────────────
  {
    name: "Uginanie sztangi łamanej",
    muscleGroups: ["BICEPS", "FOREARMS"],
    description: "Bezpieczniejsze dla nadgarstków",
    creatorUserId: "1",
  },
  {
    name: "Uginanie hantli naprzemiennie",
    muscleGroups: ["BICEPS", "FOREARMS"],
    description: "Jednostronne uginanie z rotacją",
    creatorUserId: "1",
  },
  {
    name: "Uginanie hantli młotkowe",
    muscleGroups: ["BICEPS", "FOREARMS"],
    description: "Neutralny chwyt - przedramiona",
    creatorUserId: "1",
  },
  {
    name: "Uginanie hantli siedząc",
    muscleGroups: ["BICEPS", "FOREARMS"],
    description: "Uginanie hantli w pozycji siedzącej — większa stabilizacja",
    creatorUserId: null,
  },
  {
    name: "Uginanie na modlitewniku",
    muscleGroups: ["BICEPS"],
    description: "Izolacja bicepsów",
    creatorUserId: "1",
  },
  {
    name: "Uginanie na wyciągu dolnym",
    muscleGroups: ["BICEPS"],
    description: "Stałe napięcie przez cały ruch",
    creatorUserId: "1",
  },
  {
    name: "Uginanie na ławce skośnej",
    muscleGroups: ["BICEPS"],
    description: "Większe rozciągnięcie bicepsów",
    creatorUserId: "1",
  },
  {
    name: "Bayesian curl",
    muscleGroups: ["BICEPS"],
    description: "Uginanie bicepsów na wyciągu dolnym z tyłu — maksymalne rozciągnięcie",
    creatorUserId: null,
  },

  // ── Triceps ───────────────────────────────────────────────────────────────
  {
    name: "Prostowanie ramion na wyciągu",
    muscleGroups: ["TRICEPS"],
    description: "Izolacja tricepsów",
    creatorUserId: "1",
  },
  {
    name: "Prostowanie ramion na wyciągu z liną",
    muscleGroups: ["TRICEPS"],
    description: "Wariant z liną - większy zakres ruchu",
    creatorUserId: "1",
  },
  {
    name: "Prostowanie ramienia na wyciągu jednorącz",
    muscleGroups: ["TRICEPS"],
    description: "Jednostronne prostowanie ramienia na wyciągu górnym — izolacja tricepsa",
    creatorUserId: null,
  },
  {
    name: "Wyciskanie francuskie sztangą",
    muscleGroups: ["TRICEPS"],
    description: "Leżąc - rozciąga tricepsy",
    creatorUserId: "1",
  },
  {
    name: "Wyciskanie francuskie hantlem",
    muscleGroups: ["TRICEPS"],
    description: "Jednostronne lub oburęczne",
    creatorUserId: "1",
  },
  {
    name: "Francuskie wyciskanie hantli nad głowę",
    muscleGroups: ["TRICEPS"],
    description: "Wyciskanie hantli nad głowę w pozycji stojącej lub siedzącej",
    creatorUserId: "1",
  },
  {
    name: "Wyprosty ramion z linkami wyciągu dolnego nad głową",
    muscleGroups: ["TRICEPS"],
    description: "Wyprosty ramion nad głowę z linkami wyciągu dolnego — izolacja tricepsa (głowa długa)",
    creatorUserId: null,
  },
  {
    name: "Dipy na poręczach",
    muscleGroups: ["TRICEPS", "CHEST", "SHOULDERS"],
    description: "Zaawansowane ćwiczenie z ciężarem ciała",
    creatorUserId: "1",
  },
  {
    name: "Prostowanie ramion chwyt odwrotny",
    muscleGroups: ["TRICEPS", "FOREARMS"],
    description: "Zmiana chwytu aktywuje inne włókna",
    creatorUserId: "1",
  },

  // ── Nogi ────────────────────────────────────────────────────────────────────
  {
    name: "Przysiady ze sztangą na plecach",
    muscleGroups: ["QUADS", "GLUTES", "HAMSTRINGS"],
    description: "Król ćwiczeń na nogi",
    creatorUserId: "1",
  },
  {
    name: "Przysiady bułgarskie",
    muscleGroups: ["QUADS", "GLUTES"],
    description: "Jednostronne przysiady z wyłożoną nogą",
    creatorUserId: "1",
  },
  {
    name: "Przysiad sumo",
    muscleGroups: ["QUADS", "GLUTES", "ADDUCTORS"],
    description: "Przysiad z szerszym rozstawieniem nóg",
    creatorUserId: "1",
  },
  {
    name: "Wypychanie nóg na suwnicy",
    muscleGroups: ["QUADS", "GLUTES", "HAMSTRINGS"],
    description: "Bezpieczna alternatywa dla przysiadów",
    creatorUserId: "1",
  },
  {
    name: "Hack squats",
    muscleGroups: ["QUADS", "GLUTES"],
    description: "Przysiady na maszynie",
    creatorUserId: "1",
  },
  {
    name: "Wykroki ze sztangą",
    muscleGroups: ["QUADS", "GLUTES", "HAMSTRINGS"],
    description: "Jednostronne ćwiczenie funkcjonalne",
    creatorUserId: "1",
  },
  {
    name: "Wykroki z hantlami",
    muscleGroups: ["QUADS", "GLUTES", "HAMSTRINGS"],
    description: "Łatwiejsze do wykonania niż ze sztangą",
    creatorUserId: "1",
  },
  {
    name: "Prostowanie nóg na maszynie",
    muscleGroups: ["QUADS"],
    description: "Izolacja czworogłowego",
    creatorUserId: "1",
  },
  {
    name: "Uginanie nóg leżąc",
    muscleGroups: ["HAMSTRINGS"],
    description: "Izolacja tylnej części uda",
    creatorUserId: "1",
  },
  {
    name: "Uginanie nóg siedząc",
    muscleGroups: ["HAMSTRINGS"],
    description: "Wariant z większym rozciągnięciem",
    creatorUserId: "1",
  },
  {
    name: "Hip thrust ze sztangą",
    muscleGroups: ["GLUTES", "HAMSTRINGS"],
    description: "Najlepsze na pośladki",
    creatorUserId: "1",
  },
  {
    name: "Glute bridge",
    muscleGroups: ["GLUTES"],
    description: "Izolowane spięcie pośladków leżąc",
    creatorUserId: "1",
  },
  {
    name: "Kickback na wyciągu",
    muscleGroups: ["GLUTES"],
    description: "Izolacja pośladków — odrzut nogi w tył na wyciągu dolnym",
    creatorUserId: null,
  },
  {
    name: "Step up",
    muscleGroups: ["QUADS", "GLUTES"],
    description: "Wejście na podwyższenie — jednostronne ćwiczenie na nogi i pośladki",
    creatorUserId: null,
  },
  {
    name: "Odwodzenie nogi na maszynie",
    muscleGroups: ["GLUTES", "ADDUCTORS"],
    description: "Boczna część pośladków",
    creatorUserId: "1",
  },
  {
    name: "Przywodzenie nóg na maszynie",
    muscleGroups: ["ADDUCTORS"],
    description: "Wewnętrzna część uda",
    creatorUserId: "1",
  },
  {
    name: "Wspięcia na palce stojąc",
    muscleGroups: ["CALVES"],
    description: "Podstawowe ćwiczenie na łydki",
    creatorUserId: "1",
  },
  {
    name: "Wspięcia na palce siedząc",
    muscleGroups: ["CALVES"],
    description: "Izolacja płaskiej części łydki",
    creatorUserId: "1",
  },
  {
    name: "Wypychanie łydek na suwnicy",
    muscleGroups: ["CALVES"],
    description: "Wspięcia na palce na suwnicy — izolacja łydek",
    creatorUserId: null,
  },
  {
    name: "Nordic curls",
    muscleGroups: ["HAMSTRINGS"],
    description: "Zaawansowane ćwiczenie na tylną część uda",
    creatorUserId: "1",
  },

  // ── Brzuch / Core ───────────────────────────────────────────────────────────
  {
    name: "Deska (plank)",
    muscleGroups: ["ABS", "OBLIQUES"],
    description: "Podstawowe ćwiczenie izometryczne",
    creatorUserId: "1",
  },
  {
    name: "Deska bokiem (side plank)",
    muscleGroups: ["OBLIQUES", "ABS"],
    description: "Wzmacnia skośne brzucha",
    creatorUserId: "1",
  },
  {
    name: "Unoszenie nóg w zwisie",
    muscleGroups: ["ABS", "HIP_FLEXORS"],
    description: "Zaawansowane ćwiczenie na brzuch",
    creatorUserId: "1",
  },
  {
    name: "Nożyce",
    muscleGroups: ["ABS", "HIP_FLEXORS"],
    description: "Dynamiczne ćwiczenie na dolny brzuch",
    creatorUserId: "1",
  },
  {
    name: "Martwy robak (dead bug)",
    muscleGroups: ["ABS", "HIP_FLEXORS"],
    description: "Stabilizacja core",
    creatorUserId: "1",
  },
  {
    name: "Spięcia brzucha na wyciągu",
    muscleGroups: ["ABS"],
    description: "Ćwiczenie z obciążeniem",
    creatorUserId: "1",
  },
  {
    name: "Łódka na plecach (hollow hold)",
    muscleGroups: ["ABS"],
    description: "Zaawansowana deska",
    creatorUserId: "1",
  },

  // ── Pozostałe ─────────────────────────────────────────────────────────────
  {
    name: "Spacer farmera",
    muscleGroups: ["FULL_BODY", "FOREARMS", "TRAPS"],
    description: "Chód farmera z obciążeniem",
    creatorUserId: "1",
  },
  {
    name: "Zwijanie nadgarstków ze sztangą",
    muscleGroups: ["FOREARMS"],
    description: "Wzmacnianie przedramion",
    creatorUserId: "1",
  },
] as const;

export async function seedExercises() {
  console.log("🌱 Seeding exercises...");

  // The catalogue generated from the real database (#365) wins over the hard-coded list below.
  const snapshot = loadBuiltinSnapshot();
  if (snapshot) return seedFromSnapshot(snapshot);

  // Exercise.name has no unique constraint, so createMany({ skipDuplicates })
  // cannot de-dupe by name — it only avoids PK collisions, and every run gets
  // a fresh UUID. Filter against existing names to keep the seed idempotent.
  const existing = await prisma.exercise.findMany({ select: { name: true } });
  const existingNames = new Set(existing.map((e) => e.name));
  const toCreate = exercises.filter((e) => !existingNames.has(e.name));

  await fillMissingEquipment();

  if (toCreate.length === 0) {
    console.log("✓ All exercises already exist, skipping");
    return;
  }

  const result = await prisma.exercise.createMany({
    // Same default as exercise.service: the first group is primary when the seed names none (ADR 017).
    data: toCreate.map((e) => ({ ...e, muscleGroups: [...e.muscleGroups], primaryMuscleGroups: e.muscleGroups.slice(0, 1), equipment: builtinEquipmentForName(e.name) })),
  });
  console.log(
    `✓ Created ${result.count} exercises (skipped ${exercises.length - toCreate.length} existing)`,
  );
}

/** Sets `equipment` on built-in exercises where it is still NULL (#304); never overwrites a value. */
async function fillMissingEquipment() {
  let filled = 0;
  for (const e of exercises) {
    const equipment = builtinEquipmentForName(e.name);
    if (!equipment) continue;
    const r = await prisma.exercise.updateMany({
      where: { name: e.name, equipment: null, OR: [{ creatorUserId: null }, { creatorUserId: "1" }] },
      data: { equipment },
    });
    filled += r.count;
  }
  if (filled > 0) console.log(`✓ Set equipment on ${filled} built-in exercises`);
}

const isBuiltin = (creatorUserId: string | null) => creatorUserId === null || creatorUserId === "1";

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

type ExistingRow = Omit<SnapshotExercise, "photos">;

function differs(row: ExistingRow, e: SnapshotExercise): boolean {
  return (
    row.name !== e.name ||
    row.equipment !== e.equipment ||
    row.familyId !== e.familyId ||
    row.compound !== e.compound ||
    Boolean(row.timed) !== Boolean(e.timed) ||
    row.description !== e.description ||
    !sameSet(row.muscleGroups, e.muscleGroups) ||
    !sameSet(row.primaryMuscleGroups, e.primaryMuscleGroups) ||
    !sameSet(row.muscles, e.muscles) ||
    !sameSet(row.primaryMuscles, e.primaryMuscles)
  );
}

/**
 * Upserts the snapshot built-ins by id (#365). Idempotent: unchanged rows are not written. An id that belongs to a
 * user exercise is skipped; plans, workouts and every exercise outside the snapshot are never touched.
 */
async function seedFromSnapshot(snapshot: SnapshotExercise[]) {
  const existing = (await prisma.exercise.findMany({
    where: { id: { in: snapshot.map((e) => e.id) } },
    select: {
      id: true, name: true, muscleGroups: true, primaryMuscleGroups: true, muscles: true, primaryMuscles: true,
      equipment: true, familyId: true, compound: true, timed: true, description: true, creatorUserId: true,
      photos: { select: { id: true, photoStage: true, photoUrl: true } },
    },
  })) as unknown as (ExistingRow & { id: string; photos: SnapshotPhoto[] })[];
  const byId = new Map(existing.map((r) => [r.id, r]));

  let created = 0, updated = 0, skipped = 0;
  for (const e of snapshot) {
    const { photos, ...fields } = e;
    const row = byId.get(e.id);
    if (row && !isBuiltin(row.creatorUserId)) {
      skipped++;
      continue;
    }
    if (!row) {
      await prisma.exercise.create({ data: fields as never });
      created++;
    } else if (differs(row, e)) {
      const { id, creatorUserId, ...data } = fields;
      await prisma.exercise.update({ where: { id }, data: data as never });
      updated++;
    }
    const havePhotos = new Map((row?.photos ?? []).map((p) => [p.id, p]));
    for (const p of photos) {
      const have = havePhotos.get(p.id);
      if (have && have.photoStage === p.photoStage && have.photoUrl === p.photoUrl) continue;
      await prisma.exercisePhoto.upsert({
        where: { id: p.id },
        create: { id: p.id, exerciseId: e.id, photoStage: p.photoStage as never, photoUrl: p.photoUrl },
        update: { photoStage: p.photoStage as never, photoUrl: p.photoUrl },
      });
    }
  }
  console.log(`✓ Snapshot: created ${created}, updated ${updated}, skipped ${skipped} user-owned, ${snapshot.length - created - updated - skipped} unchanged`);
}
