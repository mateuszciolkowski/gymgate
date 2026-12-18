import { newPasswordError } from "@/domain/newPassword";

// Field rules of the PWA forms. The PWA relied on browser validation (required, type=email); the new password rule is `domain/newPassword.ts`,
// so the texts for those come from the server wording (D-20): "Nieprawidłowy email",
// "Imię musi mieć minimum 2 znaki", "Nazwisko musi mieć minimum 2 znaki".

export const REQUIRED = "Wypełnij to pole";
export const INVALID_EMAIL = "Nieprawidłowy email";
export const SHORT_FIRST_NAME = "Imię musi mieć minimum 2 znaki";
export const SHORT_LAST_NAME = "Nazwisko musi mieć minimum 2 znaki";
export const PASSWORD_MISMATCH = "Hasła nie są identyczne";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type LoginField = "email" | "password";
export type RegisterField = "firstName" | "email" | "password";

export interface LoginValues {
  email: string;
  password: string;
}
export interface RegisterValues {
  firstName: string;
  email: string;
  password: string;
}

export const TERMS_REQUIRED = "Aby założyć konto, zaakceptuj Regulamin i Politykę prywatności";

export const emailError = (v: string) => (!v.trim() ? REQUIRED : EMAIL.test(v.trim()) ? undefined : INVALID_EMAIL);
/** Login only needs a password; accounts made under the old 6 character rule keep working. */
export const passwordError = (v: string) => (!v ? REQUIRED : undefined);
/** Sign up and change password: the new password rule (#344), `domain/newPassword.ts`. */
export const newPasswordFieldError = (v: string) => (!v ? REQUIRED : (newPasswordError(v) ?? undefined));

export function validateLogin(v: LoginValues): Partial<Record<LoginField, string>> {
  const errors: Partial<Record<LoginField, string>> = {};
  const email = emailError(v.email);
  const password = passwordError(v.password);
  if (email) errors.email = email;
  if (password) errors.password = password;
  return errors;
}

export function validateRegister(v: RegisterValues): Partial<Record<RegisterField, string>> {
  const errors: Partial<Record<RegisterField, string>> = validateLogin(v);
  const password = newPasswordFieldError(v.password);
  if (password) errors.password = password;
  if (!v.firstName.trim()) errors.firstName = REQUIRED;
  else if (v.firstName.trim().length < 2) errors.firstName = SHORT_FIRST_NAME;
  return errors;
}
