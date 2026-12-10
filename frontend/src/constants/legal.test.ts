import { describe, expect, it } from "vitest";
import vercel from "../../vercel.json";
import { LEGAL_PATH_PATTERN, PRIVACY_URL, TERMS_URL, legalPageFile } from "./legal";

describe("legalPageFile", () => {
  it("maps every URL form to its static file", () => {
    expect(legalPageFile("/regulamin")).toBe(TERMS_URL);
    expect(legalPageFile("/regulamin.html?x=1")).toBe(TERMS_URL);
    expect(legalPageFile("/polityka-prywatnosci/")).toBe(PRIVACY_URL);
    expect(legalPageFile("/polityka-prywatnosci.html")).toBe(PRIVACY_URL);
  });

  it("returns null for app routes", () => {
    expect(legalPageFile("/")).toBeNull();
    expect(legalPageFile("/settings")).toBeNull();
  });
});

const publicPages = Object.keys(import.meta.glob("../../public/*.html", { query: "?raw" }));

describe("legal pages are never served the SPA shell (#156)", () => {
  it.each([
    "/regulamin.html",
    "/regulamin.html?x=1",
    "/regulamin.html/",
    "/regulamin",
    "/regulamin/",
    "/polityka-prywatnosci.html",
    "/polityka-prywatnosci.html?lang=pl",
    "/polityka-prywatnosci",
  ])("service worker denylist matches %s", (url) => {
    expect(LEGAL_PATH_PATTERN.test(url)).toBe(true);
  });

  it("does not swallow SPA routes", () => {
    for (const url of ["/", "/regulamin-x", "/settings", "/x/regulamin.html"]) {
      expect(LEGAL_PATH_PATTERN.test(url)).toBe(false);
    }
  });

  it("the page links point at existing static files", () => {
    for (const url of [TERMS_URL, PRIVACY_URL]) {
      expect(LEGAL_PATH_PATTERN.test(url)).toBe(true);
      expect(publicPages).toContain(`../../public${url}`);
    }
  });

  it("vercel.json serves the clean URLs before the SPA catch-all", () => {
    const sources = vercel.rewrites.map((r) => r.source);
    expect(sources.indexOf("/regulamin")).toBeGreaterThanOrEqual(0);
    expect(sources.indexOf("/regulamin")).toBeLessThan(sources.indexOf("/(.*)"));
    expect(sources.indexOf("/polityka-prywatnosci")).toBeGreaterThanOrEqual(0);
    expect(sources.indexOf("/polityka-prywatnosci")).toBeLessThan(sources.indexOf("/(.*)"));
  });
});
