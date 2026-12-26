import { appUrl, renderMailHtml, sendMailInBackground } from "../../common/mailer.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as userRepo from "../user/user.repository.js";
import { ConflictError, ForbiddenError, UnauthorizedError } from "../../common/errors.js";
import { BUILT_IN_USER_ID } from "../../config/constants.js";
import type { RegisterDto, LoginDto } from "./auth.schema.js";

const JWT_SECRET = process.env.JWT_SECRET;
// Long-lived on purpose: the PWA must not log the user out at the gym with no network. It is
// renewed on use (POST /api/auth/renew) and revoked through `tokenVersion` (password change/reset).
const JWT_EXPIRES_IN = "90d";

type TokenUser = { id: string; email: string; isAdmin: boolean; tokenVersion?: number };

// Compared against when the e-mail is unknown, so both login failures cost one bcrypt round.
const DUMMY_HASH = "$2b$10$4ZOYxLuqsiun3xzhymqjouHDXU58F4xgZxhL78viTAwaTsjZVjooK";

/** Signs the access JWT (same payload for the PWA's 7-day token and the mobile 1-hour token). */
export const signAccessToken = (user: TokenUser, expiresIn: jwt.SignOptions["expiresIn"] = JWT_EXPIRES_IN) => {
  if (!JWT_SECRET) {
    console.error(
      "FATAL ERROR: JWT_SECRET is not defined in environment variables.",
    );
    throw new Error("Błąd konfiguracji serwera");
  }
  try {
    return jwt.sign(
      { userId: user.id, email: user.email, isAdmin: user.isAdmin, tv: user.tokenVersion ?? 0 },
      JWT_SECRET,
      { expiresIn },
    );
  } catch (err) {
    console.error("JWT Signing Error:", err);
    throw new Error("Błąd podczas generowania sesji");
  }
};

export const createAccount = async (data: RegisterDto) => {
  const existingUser = await userRepo.findUserByEmail(data.email);
  if (existingUser) {
    throw new ConflictError("Użytkownik z tym emailem już istnieje");
  }

  const hashedPassword = await bcrypt.hash(data.password, 10);

  const user = await userRepo.createUser({
    email: data.email.toLowerCase(),
    ...(data.termsVersion && { termsVersion: data.termsVersion, termsAcceptedAt: new Date() }),
    password: hashedPassword,
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone ?? null,
  });
  // Both the PWA (register) and the app (mobile register) create accounts here.
  sendMailInBackground({
    to: user.email,
    subject: "Witaj w GymGate",
    text:
      `Cześć ${user.firstName},\n\n` +
      `Twoje konto GymGate jest gotowe. Zapisuj treningi w przeglądarce i w aplikacji, dane synchronizują się same.\n` +
      `${appUrl()}`,
    html: renderMailHtml({
      heading: "Witaj w GymGate",
      paragraphs: [
        `Cześć ${user.firstName},`,
        "Twoje konto jest gotowe. Zapisuj treningi w przeglądarce i w aplikacji: dane synchronizują się między urządzeniami, także po pracy offline.",
      ],
      button: { label: "Otwórz GymGate", url: appUrl() },
      note: "Jeśli to nie Ty zakładałeś konto, napisz na adres kontaktowy podany w Regulaminie.",
    }),
  });
  return user;
};

export const verifyCredentials = async (data: LoginDto) => {
  const user = await userRepo.findUserByEmail(data.email);
  const isPasswordValid = await bcrypt.compare(data.password, user?.password ?? DUMMY_HASH);
  if (!user || !isPasswordValid) {
    throw new UnauthorizedError("Nieprawidłowy email lub hasło");
  }
  // After the password: a stranger must not learn it.
  if (user.deletionRequestedAt) throw new ForbiddenError("Konto jest zablokowane i czeka na usunięcie. Jeśli to pomyłka, napisz do nas.");
  return user;
};

export const register = async (data: RegisterDto) => {
  const user = await createAccount(data);
  const token = signAccessToken(user);
  const { password: _, ...userWithoutPassword } = user;
  return { user: userWithoutPassword, token };
};

export const login = async (data: LoginDto) => {
  const user = await verifyCredentials(data);
  const token = signAccessToken(user);
  const { password: _, ...userWithoutPassword } = user;
  return { user: userWithoutPassword, token };
};

/**
 * Deletes the account and, through the FK cascades (exercises, workouts and their items/sets,
 * stats, pending notes, plans, favorites, sync operations, refresh tokens), all its data in one
 * DELETE statement, i.e. one transaction. Wrong password -> 403 (not 401: clients treat 401 as
 * "session expired" and would log the user out).
 */
export const deleteAccount = async (userId: string, password: string) => {
  const user = await userRepo.findUserById(userId);
  if (!user) {
    throw new UnauthorizedError("Użytkownik nie znaleziony");
  }
  // The legacy "global" creator id owns the global catalogue; deleting it would delete the catalogue.
  if (user.id === BUILT_IN_USER_ID) {
    throw new ForbiddenError("Tego konta nie można usunąć");
  }
  if (!(await bcrypt.compare(password, user.password))) {
    throw new ForbiddenError("Nieprawidłowe hasło");
  }
  await eraseAccount(user);
};

/** The erasing itself, without the password check: also the last step of the admin's deletion (ADR 110). */
export const eraseAccount = async (user: { id: string; email: string; firstName: string }) => {
  await userRepo.deleteUser(user.id);
  sendMailInBackground({
    to: user.email,
    subject: "GymGate: konto zostało usunięte",
    text: `Cześć ${user.firstName},\n\nTwoje konto GymGate i wszystkie jego dane zostały usunięte. Dziękujemy za korzystanie z GymGate.`,
    html: renderMailHtml({
      heading: "Konto zostało usunięte",
      paragraphs: [`Cześć ${user.firstName},`, "Twoje konto GymGate i wszystkie jego dane (treningi, ćwiczenia, plany, statystyki) zostały usunięte."],
      note: "Kopie zapasowe bazy znikają automatycznie w ciągu 30 dni. Dziękujemy za korzystanie z GymGate.",
    }),
  });
};

export const verifyToken = (token: string) => {
  if (!JWT_SECRET) throw new Error("Błąd konfiguracji serwera");
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string; email: string };
  } catch (error) {
    throw new UnauthorizedError("Nieprawidłowy lub wygasły token");
  }
};

export const getUserFromToken = async (token: string) => {
  const decoded = verifyToken(token);
  const user = await userRepo.findUserById(decoded.userId);
  if (!user) {
    // 401 (not 404): a valid token without an existing user should force logout
    throw new UnauthorizedError("Użytkownik nie znaleziony");
  }
  const { password: _, ...userWithoutPassword } = user;
  return userWithoutPassword;
};
