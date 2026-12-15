// Version of the terms of service accepted in the register form (sent as `termsVersion`).
export const TERMS_VERSION = "1.0";
// Static pages in frontend/public.
export const TERMS_URL = "/regulamin.html";
export const PRIVACY_URL = "/polityka-prywatnosci.html";
/**
 * Every URL form of the legal pages (`/regulamin.html`, `/regulamin`, trailing slash, query string, hash).
 * The service worker must never answer these with the SPA shell (`navigateFallback`), or a visitor who has the PWA
 * installed sees the login screen instead of the terms (#156). Used by `vite.config.ts` (workbox denylist).
 */
export const LEGAL_PATH_PATTERN = /^\/(regulamin|polityka-prywatnosci)(\.html)?\/?([?#].*)?$/;

/** Static file behind a legal URL (any form matched by `LEGAL_PATH_PATTERN`), or null for every other URL. */
export function legalPageFile(pathAndSearch: string): string | null {
  if (!LEGAL_PATH_PATTERN.test(pathAndSearch)) return null;
  return pathAndSearch.startsWith("/regulamin") ? TERMS_URL : PRIVACY_URL;
}
