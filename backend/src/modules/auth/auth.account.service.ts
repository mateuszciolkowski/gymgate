import { defaultGymRelation } from "../gym/gym.service.js";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { BadRequestError, ConflictError, ForbiddenError, UnauthorizedError } from "../../common/errors.js";
import { appUrl, passwordChangedMail, renderMailHtml, sendMailInBackground } from "../../common/mailer.js";
import * as userRepo from "../user/user.repository.js";
import * as tokenRepo from "./authToken.repository.js";
import { signAccessToken } from "./auth.service.js";
import { ACCESS_TTL_SECONDS } from "./auth.mobile.service.js";
import { saveWeeklyGoals } from "../user/weeklyGoals.js";
import { saveBodyWeight } from "../user/bodyWeights.js";
import { saveTimedExercise } from "../user/timedExercises.js";
import { saveHintSettings } from "../user/hintSettings.js";
import { saveTrainingSettings } from "../user/trainingSettings.js";
import { runInUserTx } from "../../config/txContext.js";
import type { ChangePasswordDto, UpdateProfileDto } from "./auth.schema.js";

/**
 * Account self-service: password reset by e-mail, password change, e-mail change with
 * confirmation, profile edit, session renewal. Shared by the PWA and the app.
 *
 * E-mail links point at the PWA (`APP_URL`), which hosts the reset and confirmation pages for
 * both clients. Tokens are random, single use, stored only as a SHA-256 hash.
 */

const RESET_TTL_MS = 60 * 60 * 1000;
const EMAIL_CHANGE_TTL_MS = 24 * 60 * 60 * 1000;
const INVALID_LINK = "Link jest nieprawidłowy lub wygasł";
const WRONG_PASSWORD = "Nieprawidłowe hasło";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const withoutPassword = <T extends { password: string }>({ password: _, ...rest }: T) => rest;

const issueToken = async (userId: string, type: tokenRepo.AuthTokenType, ttlMs: number, newEmail?: string) => {
  const token = randomBytes(32).toString("base64url");
  await tokenRepo.replaceToken(userId, type, {
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + ttlMs),
    ...(newEmail && { newEmail }),
  });
  return token;
};

const sendInBackground = sendMailInBackground;

/** Always resolves: the caller answers 200 whether or not the address has an account. */
export const requestPasswordReset = async (email: string) => {
  const user = await userRepo.findUserByEmail(email);
  if (!user) return;
  const token = await issueToken(user.id, "PASSWORD_RESET", RESET_TTL_MS);
  sendInBackground({
    to: user.email,
    subject: "GymGate: reset hasła",
    text:
      `Cześć ${user.firstName},\n\n` +
      `aby ustawić nowe hasło do GymGate, otwórz link (ważny 60 minut):\n${appUrl()}/reset-password?token=${token}\n\n` +
      `Jeśli to nie Ty prosiłeś o reset, zignoruj tę wiadomość. Hasło pozostanie bez zmian.`,
    html: renderMailHtml({
      heading: "Reset hasła",
      paragraphs: [`Cześć ${user.firstName},`, "kliknij przycisk poniżej, aby ustawić nowe hasło do GymGate. Link jest ważny 60 minut."],
      button: { label: "Ustaw nowe hasło", url: `${appUrl()}/reset-password?token=${token}` },
      note: "Jeśli to nie Ty prosiłeś o reset, zignoruj tę wiadomość. Hasło pozostanie bez zmian.",
    }),
  });
};

/** Sets the new password and logs every session out (PWA tokens and app refresh tokens). */
export const resetPassword = async (token: string, password: string) => {
  const row = await tokenRepo.consumeToken(hash(token), "PASSWORD_RESET", new Date());
  if (!row) throw new BadRequestError(INVALID_LINK);
  const user = await tokenRepo.setPasswordAndRevokeSessions(row.userId, await bcrypt.hash(password, 10), null, new Date());
  sendInBackground(passwordChangedMail(user));
  return row.userId;
};

export const requirePassword = async (userId: string, password: string) => {
  const user = await userRepo.findUserById(userId);
  if (!user) throw new UnauthorizedError("Użytkownik nie znaleziony");
  // 403, not 401: clients treat 401 as "session expired" and would log the user out.
  if (!(await bcrypt.compare(password, user.password))) throw new ForbiddenError(WRONG_PASSWORD);
  return user;
};

/**
 * Changes the password, logs out every OTHER session and returns a fresh access token for the
 * caller. The app passes its refresh token so that its own session (token family) survives.
 */
export const changePassword = async (userId: string, data: ChangePasswordDto) => {
  await requirePassword(userId, data.currentPassword);
  const keepFamilyId = data.refreshToken ? await tokenRepo.findRefreshFamily(userId, hash(data.refreshToken)) : null;
  const user = await tokenRepo.setPasswordAndRevokeSessions(
    userId,
    await bcrypt.hash(data.newPassword, 10),
    keepFamilyId,
    new Date(),
  );
  sendInBackground(passwordChangedMail(user));
  return { token: data.refreshToken ? signAccessToken(user, ACCESS_TTL_SECONDS) : signAccessToken(user) };
};

/** Mails a confirmation link to the NEW address; the e-mail changes only when it is opened. */
export const requestEmailChange = async (userId: string, password: string, newEmailRaw: string) => {
  await sendEmailChange(await requirePassword(userId, password), newEmailRaw);
};

/** The part after the password check; the admin panel sends the same link (ADR 110). */
export const sendEmailChange = async (user: { id: string; email: string; firstName: string }, newEmailRaw: string) => {
  const newEmail = newEmailRaw.toLowerCase();
  if (newEmail === user.email.toLowerCase()) throw new BadRequestError("To jest Twój obecny adres e-mail");
  if (await userRepo.findUserByEmail(newEmail)) throw new ConflictError("Użytkownik z tym emailem już istnieje");

  const token = await issueToken(user.id, "EMAIL_CHANGE", EMAIL_CHANGE_TTL_MS, newEmail);
  sendInBackground({
    to: newEmail,
    subject: "GymGate: potwierdź nowy adres e-mail",
    text:
      `Cześć ${user.firstName},\n\n` +
      `aby potwierdzić zmianę adresu e-mail konta GymGate na ${newEmail}, otwórz link (ważny 24 godziny):\n` +
      `${appUrl()}/confirm-email?token=${token}\n\n` +
      `Jeśli to nie Ty, zignoruj tę wiadomość. Adres pozostanie bez zmian.`,
    html: renderMailHtml({
      heading: "Potwierdź nowy adres e-mail",
      paragraphs: [`Cześć ${user.firstName},`, `kliknij przycisk poniżej, aby zmienić adres e-mail konta GymGate na ${newEmail}. Link jest ważny 24 godziny.`],
      button: { label: "Potwierdź adres", url: `${appUrl()}/confirm-email?token=${token}` },
      note: "Jeśli to nie Ty, zignoruj tę wiadomość. Adres pozostanie bez zmian.",
    }),
  });
  // The old address hears about it while a reset still helps: it cancels the change (setPasswordAndRevokeSessions).
  sendInBackground({
    to: user.email,
    subject: "GymGate: prośba o zmianę adresu e-mail",
    text:
      `Cześć ${user.firstName},\n\n` +
      `ktoś poprosił o zmianę adresu e-mail Twojego konta GymGate na ${newEmail}. Adres zmieni się po potwierdzeniu z nowej skrzynki.\n` +
      `Jeśli to nie Ty, zresetuj hasło, a zmiana zostanie anulowana: ${appUrl()}/forgot-password`,
    html: renderMailHtml({
      heading: "Prośba o zmianę adresu e-mail",
      paragraphs: [
        `Cześć ${user.firstName},`,
        `ktoś poprosił o zmianę adresu e-mail Twojego konta GymGate na ${newEmail}. Adres zmieni się po potwierdzeniu z nowej skrzynki.`,
      ],
      button: { label: "To nie ja: zresetuj hasło", url: `${appUrl()}/forgot-password` },
      note: "Nowe hasło anuluje tę zmianę. Jeśli to Ty, nic nie musisz robić.",
    }),
  });
};

export const confirmEmailChange = async (token: string) => {
  const row = await tokenRepo.consumeToken(hash(token), "EMAIL_CHANGE", new Date());
  if (!row?.newEmail) throw new BadRequestError(INVALID_LINK);
  const before = await userRepo.findUserById(row.userId);
  if (!before) throw new BadRequestError(INVALID_LINK);
  try {
    await userRepo.updateUser(row.userId, { email: row.newEmail });
  } catch (error) {
    // Someone registered the address between the request and the confirmation.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("Użytkownik z tym emailem już istnieje");
    }
    throw error;
  }
  sendInBackground({
    to: before.email,
    subject: "GymGate: adres e-mail konta został zmieniony",
    text:
      `Cześć ${before.firstName},\n\n` +
      `adres e-mail Twojego konta GymGate został zmieniony na ${row.newEmail}.\n` +
      `Jeśli to nie Ty, napisz do nas. Kontakt: ${appUrl()}/regulamin.html`,
    html: renderMailHtml({
      heading: "Adres e-mail został zmieniony",
      paragraphs: [`Cześć ${before.firstName},`, `adres e-mail Twojego konta GymGate został zmieniony na ${row.newEmail}.`],
      // A reset from the old address no longer finds the account.
      button: { label: "To nie ja: napisz do nas", url: `${appUrl()}/regulamin.html` },
      note: "Jeśli zmiana była Twoja, nic nie musisz robić.",
    }),
  });
  return { userId: row.userId, email: row.newEmail };
};

export const updateProfile = async (userId: string, data: UpdateProfileDto) => {
  // Same merge as the sync push, under the same user-row lock (ADR 026).
  if (data.weeklyGoals !== undefined) await runInUserTx(userId, () => saveWeeklyGoals(userId, data.weeklyGoals!));
  if (data.bodyWeight !== undefined) await runInUserTx(userId, () => saveBodyWeight(userId, data.bodyWeight!));
  if (data.exerciseTimed !== undefined) await runInUserTx(userId, () => saveTimedExercise(userId, data.exerciseTimed!));
  if (data.hintSettings !== undefined) await runInUserTx(userId, () => saveHintSettings(userId, data.hintSettings!));
  if (data.trainingSettings !== undefined) await runInUserTx(userId, () => saveTrainingSettings(userId, data.trainingSettings!));
  return withoutPassword(
    await userRepo.updateUser(userId, {
      ...(data.firstName !== undefined && { firstName: data.firstName }),
      ...(data.lastName !== undefined && { lastName: data.lastName }),
      ...(data.phone !== undefined && { phone: data.phone || null }),
      ...(data.activePlanKey !== undefined && { activePlanKey: data.activePlanKey }),
      ...(data.defaultGymId !== undefined && (await defaultGymRelation(userId, data.defaultGymId))),
    }),
  );
};

/** Fresh PWA token for a still-valid session (sliding expiry). */
export const renewSession = async (userId: string) => {
  const user = await userRepo.findUserById(userId);
  if (!user) throw new UnauthorizedError("Użytkownik nie znaleziony");
  return { token: signAccessToken(user) };
};

/** All data of the account as one JSON document (the user's copy of their data). */
export const exportData = async (userId: string) => {
  const data = await userRepo.findUserExport(userId);
  if (!data) throw new UnauthorizedError("Użytkownik nie znaleziony");
  return { exportedAt: new Date().toISOString(), ...data };
};
