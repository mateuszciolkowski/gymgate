import { PRIVACY_URL, TERMS_URL, WEB_URL } from "./config";

// The legal pages are static files in frontend/public. The PWA service worker (and Vercel) must serve them as-is,
// so the app links to the exact file URLs without query string or fragment (#156).
describe("legal page URLs", () => {
  it("point at the static html files on the PWA host", () => {
    expect(TERMS_URL).toBe(`${WEB_URL}/regulamin.html`);
    expect(PRIVACY_URL).toBe(`${WEB_URL}/polityka-prywatnosci.html`);
  });

  it("carry no query string or fragment", () => {
    for (const url of [TERMS_URL, PRIVACY_URL]) expect(url).not.toMatch(/[?#]/);
  });
});
