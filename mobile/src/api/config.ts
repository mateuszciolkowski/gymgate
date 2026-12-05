/** Backend base URL, inlined at build time from EXPO_PUBLIC_API_URL (see .env.example). */
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

/** Base URL of the PWA, which hosts the legal pages and the pages opened from e-mail links (EXPO_PUBLIC_WEB_URL). */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "https://gymgate.vercel.app").replace(/\/+$/, "");
export const TERMS_URL = `${WEB_URL}/regulamin.html`;
export const PRIVACY_URL = `${WEB_URL}/polityka-prywatnosci.html`;
/** Version of the terms accepted in the register form; sent as `termsVersion`. */
export const TERMS_VERSION = "1.0";
