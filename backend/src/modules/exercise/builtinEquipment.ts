import type { Equipment } from "@prisma/client";

/**
 * Equipment kind of the built-in exercises (#304, ADR 029/030/035). Families (`familyId`) link versions of one
 * movement and do not encode equipment, so the kind comes from the exercise name, with explicit exceptions.
 * Smith machine, hack squat and leg press (suwnica) are PLATE_LOADED, as the schema comment says.
 * Used by the hard-coded seed list only: `prisma/data/builtinExercises.json`, which the seed prefers, carries `equipment` itself (#365).
 * The names in the data migration `fill_builtin_exercise_equipment` come from this file (builtinEquipment.test.ts keeps them equal, apart from the names changed by ADR 131).
 */

type Rule = { test: RegExp; kind: Equipment };

/** First match wins, so the order is the precedence (a "maszyna" with a Smith bar is still plate-loaded). */
export const NAME_RULES: Rule[] = [
  { test: /smith/i, kind: "PLATE_LOADED" },
  { test: /suwnic|hack/i, kind: "PLATE_LOADED" },
  { test: /maszyn/i, kind: "MACHINE" },
  { test: /wyciąg|linki|linie|linach|face pulls|pulldown/i, kind: "CABLE" },
  { test: /sztang|\bOHP\b|T-bar|landmine|hantl|kettlebell/i, kind: "FREE_WEIGHT" },
  { test: /pompki|dipy|podciąg|plank|w zwisie|dead bug|hollow|nordic|nożyce/i, kind: "BODYWEIGHT" },
];

/**
 * Names the rules cannot decide or decide wrongly. `null` = truly ambiguous, left unset.
 * Reasons: the exercise photo (seated row and seated calf machines show plates on the lever) or the movement.
 */
export const NAME_OVERRIDES: Record<string, Equipment | null> = {
  "Martwy ciąg klasyczny": "FREE_WEIGHT",
  "Martwy ciąg sumo": "FREE_WEIGHT",
  "Martwy ciąg rumuński": "FREE_WEIGHT",
  "Good morning": "FREE_WEIGHT",
  "Przysiady bułgarskie": "FREE_WEIGHT", // photo: dumbbells
  "Przysiad sumo": "FREE_WEIGHT", // photo: dumbbell
  "Step up": "FREE_WEIGHT", // photo: dumbbells
  "Spacer farmera": "FREE_WEIGHT",
  "Uginanie na modlitewniku": "FREE_WEIGHT", // photo: EZ bar
  "Uginanie na ławce skośnej": "FREE_WEIGHT", // photo: dumbbells
  "Bayesian curl": "CABLE", // description: low cable
  "Prostowanie ramion chwyt odwrotny": "CABLE", // reverse-grip pushdown
  "Wznosy tułowia na ławce rzymskiej": "BODYWEIGHT",
  "Wiosłowanie na maszynie": "PLATE_LOADED", // photo: plates on the arms
  "Wspięcia na palce stojąc": "MACHINE", // photo: stack machine
  "Wspięcia na palce siedząc": "PLATE_LOADED", // photo: plate on the lever
  "Wyciskanie na ławce skośnej głową w dół": "FREE_WEIGHT", // photo: decline barbell bench
  "Uginanie nóg leżąc": "MACHINE", // photo: lying leg curl machine
  "Uginanie nóg siedząc": "MACHINE", // photo: seated leg curl machine
  "Glute bridge": null, // photo shows a barbell, the name a bodyweight bridge: ambiguous
};

/** Kind for a built-in exercise name, or null when truly ambiguous. */
export function builtinEquipmentForName(name: string): Equipment | null {
  if (Object.prototype.hasOwnProperty.call(NAME_OVERRIDES, name)) return NAME_OVERRIDES[name]!;
  return NAME_RULES.find((r) => r.test.test(name))?.kind ?? null;
}
