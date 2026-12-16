/**
 * Detailed muscles, the body part each belongs to and the legacy group old builds read (ADR 029, ADR 034).
 * Same file in backend/src/modules/exercise/muscles.ts and frontend/src/utils/muscles.ts; fixture `shared/parity/muscles.json`.
 */

export const BODY_PARTS = [
  { value: "CHEST", label: "Klatka" },
  { value: "SHOULDERS", label: "Barki" },
  { value: "BACK", label: "Plecy" },
  { value: "BICEPS", label: "Biceps" },
  { value: "TRICEPS", label: "Triceps" },
  { value: "FOREARMS", label: "Przedramiona" },
  { value: "ABS", label: "Brzuch" },
  { value: "GLUTES", label: "Pośladki" },
  { value: "LEGS", label: "Nogi" },
  { value: "CALVES", label: "Łydki" },
  { value: "NECK", label: "Kark" },
  { value: "FULL_BODY", label: "Całe ciało" },
] as const;

export type BodyPart = (typeof BODY_PARTS)[number]["value"];

/** In display order; `legacy` is the group old builds know (ADR 017 values). */
export const MUSCLES = [
  { value: "UPPER_CHEST", label: "Górna klatka", part: "CHEST", legacy: "CHEST" },
  { value: "CHEST", label: "Klatka (środek)", part: "CHEST", legacy: "CHEST" },
  { value: "LOWER_CHEST", label: "Dolna klatka", part: "CHEST", legacy: "CHEST" },
  { value: "FRONT_DELTS", label: "Przód barków", part: "SHOULDERS", legacy: "SHOULDERS" },
  { value: "SIDE_DELTS", label: "Bok barków", part: "SHOULDERS", legacy: "SHOULDERS" },
  { value: "REAR_DELTS", label: "Tył barków", part: "SHOULDERS", legacy: "SHOULDERS" },
  { value: "LATS", label: "Najszerszy grzbietu", part: "BACK", legacy: "LATS" },
  { value: "MIDDLE_BACK", label: "Równoległoboczne (środek pleców)", part: "BACK", legacy: "MIDDLE_BACK" },
  { value: "TRAPS", label: "Czworoboczny (kaptur)", part: "BACK", legacy: "TRAPS" },
  { value: "LOWER_BACK", label: "Prostowniki grzbietu (dół pleców)", part: "BACK", legacy: "LOWER_BACK" },
  { value: "BICEPS_LONG", label: "Dwugłowy – głowa długa", part: "BICEPS", legacy: "BICEPS" },
  { value: "BICEPS_SHORT", label: "Dwugłowy – głowa krótka", part: "BICEPS", legacy: "BICEPS" },
  { value: "BRACHIALIS", label: "Ramienny", part: "BICEPS", legacy: "BICEPS" },
  { value: "TRICEPS_LONG", label: "Trójgłowy – głowa długa", part: "TRICEPS", legacy: "TRICEPS" },
  { value: "TRICEPS_LATERAL", label: "Trójgłowy – głowa boczna", part: "TRICEPS", legacy: "TRICEPS" },
  { value: "TRICEPS_MEDIAL", label: "Trójgłowy – głowa przyśrodkowa", part: "TRICEPS", legacy: "TRICEPS" },
  { value: "BRACHIORADIALIS", label: "Ramienno-promieniowy", part: "FOREARMS", legacy: "FOREARMS" },
  { value: "WRIST_FLEXORS", label: "Zginacze nadgarstka", part: "FOREARMS", legacy: "FOREARMS" },
  { value: "WRIST_EXTENSORS", label: "Prostowniki nadgarstka", part: "FOREARMS", legacy: "FOREARMS" },
  { value: "ABS", label: "Prosty brzucha", part: "ABS", legacy: "ABS" },
  { value: "OBLIQUES", label: "Skośne brzucha", part: "ABS", legacy: "OBLIQUES" },
  { value: "HIP_FLEXORS", label: "Zginacze bioder", part: "ABS", legacy: "HIP_FLEXORS" },
  { value: "GLUTES", label: "Pośladek wielki", part: "GLUTES", legacy: "GLUTES" },
  { value: "GLUTE_MEDIUS", label: "Pośladek średni", part: "GLUTES", legacy: "GLUTES" },
  { value: "QUADS", label: "Czworogłowy uda (przód uda)", part: "LEGS", legacy: "QUADS" },
  { value: "HAMSTRINGS", label: "Dwugłowy uda (tył uda)", part: "LEGS", legacy: "HAMSTRINGS" },
  { value: "ADDUCTORS", label: "Przywodziciele uda", part: "LEGS", legacy: "ADDUCTORS" },
  { value: "GASTROCNEMIUS", label: "Brzuchaty łydki", part: "CALVES", legacy: "CALVES" },
  { value: "SOLEUS", label: "Płaszczkowaty", part: "CALVES", legacy: "CALVES" },
  { value: "TIBIALIS", label: "Piszczelowy przedni", part: "CALVES", legacy: "CALVES" },
  { value: "NECK", label: "Kark", part: "NECK", legacy: "NECK" },
  { value: "FULL_BODY", label: "Całe ciało", part: "FULL_BODY", legacy: "FULL_BODY" },
] as const;

export type Muscle = (typeof MUSCLES)[number]["value"];

export const EQUIPMENT = [
  { value: "FREE_WEIGHT", label: "Wolny ciężar" },
  { value: "MACHINE", label: "Maszyna" },
  { value: "PLATE_LOADED", label: "Maszyna na talerze" },
  { value: "CABLE", label: "Wyciąg" },
  { value: "BODYWEIGHT", label: "Masa ciała" },
] as const;

export type Equipment = (typeof EQUIPMENT)[number]["value"];

/** Legacy-only groups (each named after its body part) and what an old build means by them: the part's muscles. */
const LEGACY_ONLY: Record<string, string[]> = {
  BACK: ["LATS", "MIDDLE_BACK"],
  SHOULDERS: ["FRONT_DELTS", "SIDE_DELTS", "REAR_DELTS"],
  BICEPS: ["BICEPS_LONG", "BICEPS_SHORT", "BRACHIALIS"],
  TRICEPS: ["TRICEPS_LONG", "TRICEPS_LATERAL", "TRICEPS_MEDIAL"],
  FOREARMS: ["BRACHIORADIALIS", "WRIST_FLEXORS", "WRIST_EXTENSORS"],
  CALVES: ["GASTROCNEMIUS", "SOLEUS", "TIBIALIS"],
};

const byValue = new Map<string, (typeof MUSCLES)[number]>(MUSCLES.map((m) => [m.value, m]));
const uniq = (xs: string[]) => [...new Set(xs)];

export const bodyPartLabel = (p: string): string => BODY_PARTS.find((b) => b.value === p)?.label ?? p;
/** A legacy-only value (user rows keep e.g. a generic BICEPS) reads as its body part. */
export const muscleLabel = (m: string): string => byValue.get(m)?.label ?? bodyPartLabel(m);
/** Legacy-only values are named after their part, so anything unknown is its own part. */
export const bodyPartOf = (m: string): string => byValue.get(m)?.part ?? m;
export const equipmentLabel = (e: string): string => EQUIPMENT.find((x) => x.value === e)?.label ?? e;
export const musclesOfPart = (p: string): string[] => MUSCLES.filter((m) => m.part === p).map((m) => m.value);

/** Detailed muscles -> the groups old builds read, order kept, no duplicates. */
export function toLegacy(muscles: readonly string[]): string[] {
  return uniq(muscles.map((m) => byValue.get(m)?.legacy ?? m));
}

/** Groups an old build sent -> detailed muscles. */
export function fromLegacy(groups: readonly string[]): string[] {
  return uniq(groups.flatMap((g) => LEGACY_ONLY[g] ?? [g]));
}

/** Body parts of a muscle list, order of first appearance. */
export function bodyParts(muscles: readonly string[]): string[] {
  return uniq(muscles.map(bodyPartOf));
}

/**
 * The detailed muscles of an exercise; rows from servers before ADR 029 have only the legacy groups,
 * and user rows may still hold a legacy-only value such as BICEPS (ADR 034), expanded the same way.
 */
export function exerciseMuscles(e: { muscles?: readonly string[] | null; muscleGroups: readonly string[] }): string[] {
  return fromLegacy(e.muscles && e.muscles.length > 0 ? e.muscles : e.muscleGroups);
}

/** Primary detailed muscles: the field kept to the listed ones, else fromLegacy of the legacy primary, else the first muscle. */
export function exercisePrimaryMuscles(e: {
  muscles?: readonly string[] | null;
  primaryMuscles?: readonly string[] | null;
  muscleGroups: readonly string[];
  primaryMuscleGroups?: readonly string[] | null;
}): string[] {
  const all = exerciseMuscles(e);
  const legacyPrimary = (e.primaryMuscleGroups ?? []).filter((g) => e.muscleGroups.includes(g));
  const wanted =
    e.muscles && e.muscles.length > 0
      ? fromLegacy(e.primaryMuscles ?? [])
      : fromLegacy(legacyPrimary.length > 0 ? legacyPrimary : e.muscleGroups.slice(0, 1));
  const kept = uniq([...wanted]).filter((m) => all.includes(m));
  return kept.length > 0 ? kept : all.slice(0, 1);
}

/** Other exercises whose main muscles overlap (versions of the same movement excluded), best match first, ties by name. */
export function similarExercises<
  T extends {
    id: string;
    name: string;
    familyId?: string | null;
    muscles?: readonly string[] | null;
    primaryMuscles?: readonly string[] | null;
    muscleGroups: readonly string[];
    primaryMuscleGroups?: readonly string[] | null;
  },
>(ex: T, all: readonly T[], limit = 6): T[] {
  const primary = exercisePrimaryMuscles(ex);
  const muscles = exerciseMuscles(ex);
  return all
    .filter((o) => o.id !== ex.id && !(ex.familyId && o.familyId === ex.familyId))
    .map((o) => {
      const own = exercisePrimaryMuscles(o);
      const shared = own.filter((m) => primary.includes(m)).length;
      const overlap = exerciseMuscles(o).filter((m) => muscles.includes(m)).length;
      return { o, shared, score: shared * 3 + overlap - Math.abs(own.length - primary.length) };
    })
    .filter((s) => s.shared > 0)
    .sort((a, b) => b.score - a.score || a.o.name.localeCompare(b.o.name, "pl"))
    .slice(0, limit)
    .map((s) => s.o);
}
