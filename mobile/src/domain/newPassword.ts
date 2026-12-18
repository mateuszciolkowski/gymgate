/**
 * Rule for a NEW password (#344): at least 8 characters with a letter and a digit. Used by sign up, reset and
 * change password only; login and account deletion accept whatever the account already has. Same rule and texts
 * as the PWA (`frontend/src/utils/newPassword.ts`), the backend (`auth.schema.ts`) and the fixture
 * `shared/parity/newPassword.json`: keep the copies identical.
 */
export const MIN_PASSWORD_LENGTH = 8;
export const PASSWORD_TOO_SHORT = "Hasło musi mieć co najmniej 8 znaków";
export const PASSWORD_NEEDS_LETTER_AND_DIGIT = "Hasło musi zawierać literę i cyfrę";
export const PASSWORD_PLACEHOLDER = "Min. 8 znaków, litera i cyfra";

/** Polish error for a weak new password, or null when it is acceptable. */
export function newPasswordError(value: string): string | null {
  if (value.length < MIN_PASSWORD_LENGTH) return PASSWORD_TOO_SHORT;
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) return PASSWORD_NEEDS_LETTER_AND_DIGIT;
  return null;
}
