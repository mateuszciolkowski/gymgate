import { z } from "zod";

const email = z.string().trim().email("Nieprawidłowy email").max(254);
// A NEW password (sign up, reset, change; #344): 8+ characters with a letter and a digit. Login and account
// deletion accept existing passwords. Rule and texts: shared/parity/newPassword.json.
// bcrypt reads only the first 72 bytes, so longer passwords are refused instead of silently cut.
const newPassword = z
  .string()
  .min(8, "Hasło musi mieć co najmniej 8 znaków")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "Hasło musi zawierać literę i cyfrę")
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Hasło jest za długie (maksymalnie 72 bajty)");
const emailToken = z.string().min(20).max(200);
const name = (label: string) => z.string().trim().min(2, `${label} musi mieć minimum 2 znaki`).max(100);

// Not asked for at sign up (#171); stored as "" when missing, because both clients read it as a text.
const lastName = z.string().trim().refine((v) => v.length !== 1, "Nazwisko musi mieć minimum 2 znaki");

export const registerSchema = z.object({
  body: z.object({
    email,
    password: newPassword,
    firstName: z.string().min(2, "Imię musi mieć minimum 2 znaki"),
    lastName: lastName.default(""),
    phone: z.string().max(30).optional(),
    // Version of the terms of service the user accepted in the form (absent in old app builds).
    termsVersion: z.string().max(20).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string().min(1, "Hasło jest wymagane"),
  }),
});

export const deleteAccountSchema = z.object({
  body: z.object({ password: z.string().min(1, "Hasło jest wymagane") }),
});

export const forgotPasswordSchema = z.object({ body: z.object({ email }) });
export const resetPasswordSchema = z.object({ body: z.object({ token: emailToken, password: newPassword }) });
export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, "Hasło jest wymagane"),
    newPassword,
    // The app sends its refresh token so that its own session survives the revocation.
    refreshToken: z.string().min(1).max(200).optional(),
  }),
});
export const changeEmailSchema = z.object({
  body: z.object({ password: z.string().min(1, "Hasło jest wymagane"), newEmail: email }),
});
export const confirmEmailSchema = z.object({ body: z.object({ token: emailToken }) });
/** Weekly goals over time (ADR 022): `week` = Monday-based index of the first week the goal applies to. */
export const weeklyGoals = z
  .array(z.object({ week: z.number().int().min(0).max(100_000), goal: z.number().int().min(1).max(7) }))
  .min(1)
  .max(500)
  .refine((list) => list.every((p, i) => i === 0 || p.week > list[i - 1]!.week), "Tygodnie muszą być rosnące");
/** One body weight change (ADR 038): `kg` sets the entry of that calendar day, null removes it. */
export const bodyWeight = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data w formacie RRRR-MM-DD")
    .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d), "Nieprawidłowa data"),
  kg: z
    .number()
    .min(20, "Waga od 20 kg")
    .max(400, "Waga do 400 kg")
    .refine((kg) => Math.abs(kg * 10 - Math.round(kg * 10)) < 1e-9, "Waga z dokładnością do 0,1 kg")
    .nullable(),
});
/** One exercise the user measures in time (true) or in repetitions (false) (ADR 128). */
export const exerciseTimed = z.object({ exerciseId: z.string().uuid(), timed: z.boolean() });
const repCount = z.number().int().min(1).max(50);
const repRange = z.object({ repMin: repCount, repMax: repCount }).refine((r) => r.repMax >= r.repMin, "Zakres powtórzeń jest odwrócony");
const setCount = z.number().int().min(1).max(10);
const perExercise = <T extends z.ZodTypeAny>(value: T) =>
  z.record(z.string().min(1).max(64), value).refine((map) => Object.keys(map).length <= 2000, "Za dużo ćwiczeń");
/** Changed settings of the weight hints (ADR 149); null (or `muted: false`) takes an exercise's own choice away. */
export const hintSettings = z
  .object({
    enabled: z.boolean(),
    repMin: repCount,
    repMax: repCount,
    extraSets: z.boolean(),
    addWeight: z.boolean(),
    addReps: z.boolean(),
    lighter: z.boolean(),
    pace: z.enum(["sure", "often"]),
    commonRange: repRange.nullable(),
    defaultSets: setCount,
    useBodyWeight: z.boolean(),
    ranges: perExercise(repRange.nullable()),
    sets: perExercise(setCount.nullable()),
    muted: perExercise(z.boolean()),
  })
  .partial();
/** Training settings that were changed (ADR 173). */
export const trainingSettings = z
  .object({
    reserve: z.boolean(),
    warmUp: z.boolean(),
    plates: z.boolean(),
    restEnabled: z.boolean(),
    restSeconds: z.union([z.literal(60), z.literal(90), z.literal(120), z.literal(180)]),
    weightTracking: z.boolean(),
    weightStep: z.union([z.literal(1), z.literal(2.5), z.literal(5)]),
    statsUnit: z.enum(["kg", "lb"]),
  })
  .partial();
export const updateProfileSchema = z.object({
  body: z.object({
    firstName: name("Imię").optional(),
    lastName: lastName.pipe(z.string().max(100)).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    defaultGymId: z.string().uuid().nullable().optional(),
    weeklyGoals: weeklyGoals.optional(),
    bodyWeight: bodyWeight.optional(),
    exerciseTimed: exerciseTimed.optional(),
    hintSettings: hintSettings.optional(),
    trainingSettings: trainingSettings.optional(),
    // ADR 067: the active plan (programId of a plan with days, or a plan id); null clears it.
    activePlanKey: z.string().min(1).max(64).nullable().optional(),
  }),
});

// Mobile sessions: same credentials validation as the PWA endpoints plus optional device info.
const device = {
  deviceId: z.string().min(1).max(128).optional(),
  deviceName: z.string().max(100).optional(),
};

export const mobileRegisterSchema = z.object({ body: registerSchema.shape.body.extend(device) });
export const mobileLoginSchema = z.object({ body: loginSchema.shape.body.extend(device) });
export const refreshTokenSchema = z.object({
  body: z.object({ refreshToken: z.string().min(1, "Token odświeżania jest wymagany").max(200) }),
});

export type RegisterDto = z.infer<typeof registerSchema>["body"];
export type LoginDto = z.infer<typeof loginSchema>["body"];
export type MobileRegisterDto = z.infer<typeof mobileRegisterSchema>["body"];
export type MobileLoginDto = z.infer<typeof mobileLoginSchema>["body"];
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>["body"];
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>["body"];
