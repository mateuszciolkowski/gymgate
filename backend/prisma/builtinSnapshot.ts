import * as fs from "fs";
import { fileURLToPath } from "url";

/**
 * Built-in exercise catalogue snapshot (#365): the exercises of the shared database that are built in
 * (`creatorUserId` NULL or "1") with their photos, as a deterministic JSON file that the seed loads.
 * Written by `npm run exercises:snapshot` (read-only), never contains plans, workouts or user data.
 */

export const SNAPSHOT_PATH = fileURLToPath(new URL("./data/builtinExercises.json", import.meta.url));

export type SnapshotPhoto = { id: string; photoStage: string; photoUrl: string };

export type SnapshotExercise = {
  id: string;
  name: string;
  muscleGroups: string[];
  primaryMuscleGroups: string[];
  muscles: string[];
  primaryMuscles: string[];
  equipment: string | null;
  familyId: string | null;
  compound: boolean | null;
  /** Measured in time by default (ADR 128); written to the file only when true. */
  timed?: boolean;
  description: string | null;
  creatorUserId: string | null;
  photos: SnapshotPhoto[];
};

type PhotoRow = { id: string; photoStage: string; photoUrl: string };
export type ExerciseRow = Omit<SnapshotExercise, "photos"> & {
  photos?: PhotoRow[];
  createdAt?: Date;
  updatedAt?: Date;
};

const byString = <T,>(key: (x: T) => string) => (a: T, b: T) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

/** Pure mapping from database rows to snapshot entries: whitelisted fields only, everything sorted (arrays too). */
export function snapshotFromRows(rows: ExerciseRow[]): SnapshotExercise[] {
  return rows
    .filter((r) => r.creatorUserId === null || r.creatorUserId === "1")
    .map((r) => ({
      id: r.id,
      name: r.name,
      muscleGroups: [...r.muscleGroups].sort(),
      primaryMuscleGroups: [...r.primaryMuscleGroups].sort(),
      muscles: [...r.muscles].sort(),
      primaryMuscles: [...r.primaryMuscles].sort(),
      equipment: r.equipment ?? null,
      familyId: r.familyId ?? null,
      compound: r.compound ?? null,
      ...(r.timed && { timed: true }),
      description: r.description ?? null,
      creatorUserId: r.creatorUserId,
      photos: (r.photos ?? [])
        .map((p) => ({ id: p.id, photoStage: p.photoStage, photoUrl: p.photoUrl }))
        .sort(byString((p) => p.id)),
    }))
    .sort(byString((e) => e.id));
}

export function serializeSnapshot(entries: SnapshotExercise[]): string {
  return `${JSON.stringify(entries, null, 2)}\n`;
}

/** Throws on a malformed file, so a broken snapshot is never half-applied. */
export function parseSnapshot(text: string): SnapshotExercise[] {
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error("builtinExercises.json must be an array");
  const ids = new Set<string>();
  for (const [i, e] of data.entries()) {
    const x = e as Partial<SnapshotExercise> | null;
    if (!x || typeof x.id !== "string" || !x.id || typeof x.name !== "string" || !x.name || !Array.isArray(x.muscleGroups)) {
      throw new Error(`builtinExercises.json: invalid entry #${i}`);
    }
    if (ids.has(x.id)) throw new Error(`builtinExercises.json: duplicate id ${x.id}`);
    ids.add(x.id);
    if (x.creatorUserId !== null && x.creatorUserId !== "1") {
      throw new Error(`builtinExercises.json: ${x.id} is not a built-in exercise`);
    }
    const arrays = [x.primaryMuscleGroups, x.muscles, x.primaryMuscles, x.photos];
    const photoOk = (p: unknown) =>
      !!p && ["id", "photoStage", "photoUrl"].every((k) => typeof (p as Record<string, unknown>)[k] === "string");
    if (!arrays.every(Array.isArray) || !x.photos!.every(photoOk)) {
      throw new Error(`builtinExercises.json: invalid entry #${i}`);
    }
  }
  // Rebuilt through the whitelist: an unknown key (e.g. a nested Prisma write) never reaches the seed.
  return snapshotFromRows(data as ExerciseRow[]);
}

/** The snapshot, or null when the file does not exist (the seed then uses its hard-coded list). */
export function loadBuiltinSnapshot(path: string = SNAPSHOT_PATH): SnapshotExercise[] | null {
  if (!fs.existsSync(path)) return null;
  return parseSnapshot(fs.readFileSync(path, "utf8"));
}
