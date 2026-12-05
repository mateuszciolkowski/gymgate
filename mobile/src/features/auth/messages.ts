import { HttpError, NetworkError, ReauthRequiredError, TimeoutError } from "@/api/errors";

/** Fallback of the account forms (same text as the PWA) when the server sent no message of its own. */
export const SERVER_TEXT = "Serwer jest chwilowo niedostępny. Spróbuj ponownie za chwilę.";
export const REAUTH_TEXT ="Sesja wygasła. Zaloguj się ponownie.";
export const NETWORK_TEXT = "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.";
export const RATE_LIMIT_TEXT = "Zbyt wiele prób. Spróbuj ponownie później.";

/**
 * What the auth banner shows: the server's own text (PWA behaviour), the rate-limit text for 429,
 * the D-19 text without a network, or the PWA fallback.
 */
export function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof NetworkError || error instanceof TimeoutError) return NETWORK_TEXT;
  if (error instanceof ReauthRequiredError) return REAUTH_TEXT;
  if (error instanceof HttpError) {
    // The validation middleware answers "Validation failed" plus the Polish text of each rule in `details`.
    const detail = (error.body as { details?: { message?: unknown }[] } | null)?.details?.[0]?.message;
    if (typeof detail === "string" && detail) return detail;
    if (error.status === 429) return error.message.startsWith("HTTP ") ? RATE_LIMIT_TEXT : error.message;
    return error.message.startsWith("HTTP ") ? fallback : error.message;
  }
  return fallback;
}
