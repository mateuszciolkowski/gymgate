import type { Equipment } from "@prisma/client";

/**
 * Equipment kind of the built-in exercises (#304, ADR 029/030/035). Families (`familyId`) link versions of one
 * movement and do not encode equipment, so the kind comes from the exercise name, with explicit exceptions.
 * Smith machine, hack squat and leg press (suwnica) are PLATE_LOADED, as the schema comment says.
 * The data migration `fill_builtin_exercise_equipment` is generated from this file (builtinEquipment.test.ts keeps them equal).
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
  "Farmer walk": "FREE_WEIGHT",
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

/**
 * Stable ids of exercises that have photos in `backend/uploads/exercise-photos` (production catalogue, which has
 * renamed and extra exercises compared with the seed). The comment is the photo slug.
 */
// TODO(#365): drop this id map once the owner has generated prisma/data/builtinExercises.json (npm run exercises:snapshot) and the
// snapshot carries `equipment` for every built-in; the seed then no longer needs the name/id inference.
export const ID_KINDS: Record<string, Equipment> = {
  "8ee6653a-f690-49c3-a848-f44297e90258": "FREE_WEIGHT", // alternating-dumbbell-curl
  "be30d020-d45d-469c-813a-1e6a016a6745": "BODYWEIGHT", // assisted-pull-up-band
  "f619c162-930c-4b36-bd69-02a9acc40c80": "FREE_WEIGHT", // barbell-back-squat
  "597eb187-04fa-4041-8ef4-88e8d2517cc2": "FREE_WEIGHT", // barbell-bench-press
  "37e1cf06-f148-4d02-a10d-11b9be5bcbf1": "FREE_WEIGHT", // barbell-french-press
  "76416213-6652-4258-b14a-e7b0f83a7f5d": "FREE_WEIGHT", // barbell-hip-thrust
  "c8313645-69b9-47ab-b478-02854eb2bb9c": "FREE_WEIGHT", // barbell-lunges
  "1c4d67b1-56c7-4953-88ec-ad537bf07a3b": "FREE_WEIGHT", // barbell-overhead-press
  "4d1eb45a-312d-459e-b2ea-e65649f5cc7a": "FREE_WEIGHT", // barbell-shrugs
  "0558696e-a14d-4672-b5b2-2c132ad8eaa1": "CABLE", // bayesian-curl
  "8dc7fd9b-5d04-48b6-bc60-3ace1cbe9931": "FREE_WEIGHT", // bent-over-dumbbell-raise
  "32941a02-31f3-44fa-a06f-26503ca4ed42": "FREE_WEIGHT", // bulgarian-split-squat
  "f1d2bf86-6124-4a20-b16b-932033f296e2": "CABLE", // cable-crossover
  "9edf0866-c93b-43a3-a563-79b301617da7": "CABLE", // cable-crunch
  "ea62d3db-bffb-483a-b675-35bb9a2ccc70": "CABLE", // cable-kickback
  "058ebeed-02d0-4845-8683-12d91d7da219": "CABLE", // cable-side-raise
  "c112422a-619e-4f96-8ec1-2849eb6f49ed": "CABLE", // cable-triceps-pushdown
  "eb231b25-a053-45ea-af67-8e37377a67b8": "PLATE_LOADED", // calf-press (suwnica)
  "1342e246-1a8c-4f10-a4f1-0e90feede883": "FREE_WEIGHT", // chest-supported-incline-dumbbell-row
  "4def539b-c567-45aa-a62c-eb1f4435a397": "PLATE_LOADED", // chest-supported-t-bar-row (the T-bar row kept its id)
  "f20b387f-9dba-4f5f-9c49-629b9934b6c0": "BODYWEIGHT", // chin-ups
  "1d267e59-5158-4733-ba09-0fedaf54d8b9": "FREE_WEIGHT", // close-grip-bench-press
  "b3bc2ec8-5895-4539-8f53-187dca077cc2": "FREE_WEIGHT", // close-grip-bench-press
  "9786eb30-e175-474e-accb-8bb874a1823e": "CABLE", // close-grip-lat-pulldown
  "2b90ac24-c32d-44f4-99b4-b8fbdc453c08": "BODYWEIGHT", // dead-bug
  "8fa0d0b7-3480-4f44-9bd9-f19bf38a1cc9": "FREE_WEIGHT", // deadlift-conventional
  "88bd7054-5bd7-426a-b26e-fc5d4cd7c8bf": "FREE_WEIGHT", // decline-barbell-bench-press
  "54cbb862-0f51-45a6-bef1-2cafc312fc69": "BODYWEIGHT", // diamond-pushups
  "f806c2b5-fd1e-4b64-9577-2328505e4bb7": "FREE_WEIGHT", // dumbbell-bench-press
  "3d1e5a8d-6651-4581-b2e7-9d0b97448adc": "FREE_WEIGHT", // dumbbell-french-press
  "dbc2ec4c-a9e2-4571-a656-5295ca7e87d1": "FREE_WEIGHT", // dumbbell-front-raise
  "3f2c3228-9b9c-4a8f-a450-efd22e04a770": "FREE_WEIGHT", // dumbbell-lateral-raise
  "5c29ff89-53bc-4215-aa50-4aa1dbefa0df": "FREE_WEIGHT", // dumbbell-lunges
  "0a3bcfa4-bddc-4e83-a48a-175a906be16a": "FREE_WEIGHT", // dumbbell-overhead-press
  "6df91f08-1d55-4183-8e21-cb55c05c2b4f": "FREE_WEIGHT", // dumbbell-overhead-triceps-extension
  "59f984b1-3c92-4db5-a5ae-d766751a482b": "FREE_WEIGHT", // dumbbell-pullover
  "2d55a1a4-6500-4b80-988f-fb104ae1bb82": "FREE_WEIGHT", // dumbbell-row
  "982e567e-9aa1-4416-9f33-ac026187a782": "FREE_WEIGHT", // dumbbell-shrugs
  "9cec6516-aba7-4486-9246-7ced5f68c360": "FREE_WEIGHT", // ez-bar-curl
  "cb2387d4-786c-46ba-bcc8-83b8312b1272": "CABLE", // face-pulls
  "750b36c9-354d-40f7-81c6-75c31a929157": "FREE_WEIGHT", // farmers-walk
  "342c1cb0-a894-4310-9325-5994a345b7f0": "FREE_WEIGHT", // flat-bench-dumbbell-fly
  "c1aedcce-e152-44bb-9442-db38b5670314": "FREE_WEIGHT", // good-morning
  "ddb98e9c-e288-4b6b-9a04-72594876f5cb": "PLATE_LOADED", // hack-squat
  "653c6419-8254-460d-bb86-72f8cedf61ce": "FREE_WEIGHT", // hammer-curl
  "c6bcc3a9-b1d2-4284-996b-344fd15e5e00": "BODYWEIGHT", // hanging-leg-raise
  "e6ade511-ceff-4759-a9db-4a7efd57f098": "MACHINE", // hip-abduction-machine
  "3ab50c4b-319a-4075-8909-1ddb24d69d4b": "MACHINE", // hip-adduction-machine
  "8034089f-0867-4fae-8cbc-375452531fa0": "BODYWEIGHT", // hollow-body-hold
  "4825b239-d12a-4d65-9d73-cc6c8fabc902": "BODYWEIGHT", // hyperextension (Roman bench)
  "c76cba51-0100-4641-892a-c19372bfc418": "FREE_WEIGHT", // incline-barbell-bench-press
  "f6285e6b-ca0e-4703-8d2b-a5f537e4c6cd": "FREE_WEIGHT", // incline-dumbbell-curl
  "c2fd3dc0-1ee2-4879-9370-e3da44decc97": "FREE_WEIGHT", // incline-dumbbell-fly
  "8bab07b5-b4ff-4571-a4c8-36710e24f69c": "FREE_WEIGHT", // incline-dumbbell-press
  "97ab33dd-2375-48dd-9a1b-25c16cab01ac": "CABLE", // lat-pulldown (cable station)
  "cbcfb23a-2037-429b-a3fb-80e6ac1a3820": "MACHINE", // leg-extension
  "972d4990-cea1-42b7-a127-ffe3185116b4": "PLATE_LOADED", // leg-press (suwnica)
  "1bcaad0d-f775-48e2-9d8d-3296fe516bcf": "BODYWEIGHT", // leg-scissors
  "94d4db12-c1e8-4f2d-9dba-3db21da70f9a": "CABLE", // low-cable-curl
  "c59d2ef8-d1e5-4925-a4d3-103ca590f1dd": "MACHINE", // lying-leg-curl
  "b11f4a10-6954-429f-a64b-c6ffa97e755d": "MACHINE", // machine-assisted-pull-up (counterweight stack)
  "b5a993e3-7055-4d88-b34e-e8fcfe744aee": "MACHINE", // machine-chest-fly
  "ec3136b9-36de-422a-9297-61f9f0f1378f": "PLATE_LOADED", // machine-decline-press (photo: plates)
  "3540c002-a996-4ad2-8d39-2fff734ea296": "MACHINE", // machine-dips
  "86f98983-c65a-4003-a02c-be3baa89918a": "MACHINE", // machine-lat-pulldown
  "f3d17776-330f-4bb6-85b6-3527572fced6": "MACHINE", // machine-lateral-raise
  "2f923c0f-f555-4aee-a55d-5b8b396ee931": "MACHINE", // machine-reverse-fly
  "55cf96ba-cc58-4b21-b97c-af56299759f2": "BODYWEIGHT", // nordic-curls
  "e5eeea2a-e7bd-4ad3-a813-3f35df540f29": "BODYWEIGHT", // overhand-pull-up
  "d8f1a019-340c-49bf-b567-708bfc9dc090": "CABLE", // overhead-cable-triceps-extension
  "c82138c6-0694-452f-a651-03b4f6c28e2b": "BODYWEIGHT", // parallel-bar-dips
  "9554fbdc-558f-458e-a9c7-995df73e011f": "MACHINE", // peck-deck
  "708ca767-dbcc-44bf-b798-10d760f0fdef": "BODYWEIGHT", // plank
  "eea15b92-a2f5-4928-ac3b-f4cf8dfd4d9e": "FREE_WEIGHT", // preacher-curl (EZ bar)
  "c3ebad21-3213-4209-b2ea-b75a57d69f40": "BODYWEIGHT", // push-ups
  "f4f55fc2-b1bb-452b-ba04-af3d7a721107": "CABLE", // reverse-grip-triceps-pushdown
  "3efee39e-cf8d-4cc9-b302-f2df51077b96": "FREE_WEIGHT", // romanian-deadlift
  "708dcd85-f14d-4ef3-8486-87bca5b21df0": "CABLE", // rope-triceps-pushdown
  "9fa10faa-4e60-45c3-970f-bf1ad1d1cda2": "CABLE", // seated-cable-row
  "e01b4745-e0ae-4b95-896a-f419126d8379": "PLATE_LOADED", // seated-calf-raise (photo: plate on the lever)
  "660f6f8e-9757-46a0-ace4-f867765ca3e5": "FREE_WEIGHT", // seated-dumbbell-curl
  "47c8d3e0-49ab-46cb-83a0-ceda982e9338": "MACHINE", // seated-leg-curl
  "6fa51c0e-94b9-439e-8caa-cf97d46b4016": "PLATE_LOADED", // seated-machine-row (photo: plates)
  "1f9f148e-9e87-445c-85aa-ce637a56b851": "MACHINE", // seated-machine-shoulder-press
  "06ec7e10-8ac2-4291-b825-ec92589e4616": "BODYWEIGHT", // side-plank
  "aa9cb050-cdcf-42ac-9383-d5b3d610cc5c": "CABLE", // single-arm-cable-rear-delt-fly
  "40e5d5ca-4539-408e-a160-4ff089d6a375": "CABLE", // single-arm-cable-triceps-extension
  "2d028553-1b19-4222-8e37-160e53ddcf03": "FREE_WEIGHT", // single-leg-romanian-deadlift
  "1bba4def-c877-4ec4-a2b3-04e8e32803df": "PLATE_LOADED", // smith-machine-bulgarian-split-squat
  "cd2bef09-7a97-4ea1-8b53-cecc7c05d88c": "MACHINE", // standing-calf-raise (photo: stack machine)
  "48c6279a-7f09-4dbd-8be6-4d3c3070a614": "FREE_WEIGHT", // step-up
  "e80759d9-8251-49cc-a4d2-81247c3891a1": "FREE_WEIGHT", // sumo-deadlift
  "c13487aa-a9e6-4f8c-98bb-d52bee6f3297": "FREE_WEIGHT", // sumo-squat
  "5f1bf597-04d2-48d3-ad0a-ffc2fa012297": "FREE_WEIGHT", // t-bar-row-landmine
  "f493e4c9-186b-4e97-8c56-b178c91d6439": "CABLE", // triceps-rope-pushdown
  "da7b4b20-acd7-4ae7-88db-1fde7f5206d8": "FREE_WEIGHT", // underhand-barbell-row
  "0d2a5d0f-22a9-499f-a35c-8fc8c3a629d0": "FREE_WEIGHT", // wrist-curls
};

/** Kind for a built-in exercise name, or null when truly ambiguous. */
export function builtinEquipmentForName(name: string): Equipment | null {
  if (Object.prototype.hasOwnProperty.call(NAME_OVERRIDES, name)) return NAME_OVERRIDES[name]!;
  return NAME_RULES.find((r) => r.test.test(name))?.kind ?? null;
}
