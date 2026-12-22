/** The optional phone number of the profile: digits with spaces, dashes, brackets and a leading "+". Same as the other client's `frontend/src/utils/phone.ts`; fixture shared/parity/phone.json. */
export const PHONE_INVALID = "Podaj poprawny numer telefonu albo zostaw puste pole";

/** `saved`: a number from before this rule does not block saving the name. */
export function phoneError(value: string, saved: string | null | undefined): string | null {
  const phone = value.trim();
  if (phone === "" || phone === (saved ?? "").trim()) return null;
  const digits = phone.replace(/\D/g, "").length;
  return /^\+?[\d\s()-]+$/.test(phone) && digits >= 7 && digits <= 15 ? null : PHONE_INVALID;
}
