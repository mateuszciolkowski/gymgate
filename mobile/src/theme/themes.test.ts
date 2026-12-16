import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fontAssets } from "./fontAssets";
import { THEME_NAMES, themes } from "./themes.generated";
import { displayFontFamily, pwaBarlow } from "./typography";
import type { GeneratedThemeName } from "./types";

const root = join(__dirname, "../..");

describe("generated themes", () => {
  it("is up to date with frontend/src/index.css", () => {
    expect(() =>
      execFileSync(process.execPath, [join(root, "tools/gen-themes.mjs"), "--check"], {
        stdio: "pipe",
      }),
    ).not.toThrow();
  });

  it("contains the 7 classic PWA themes, then the 18 crazy ones (ADR 032)", () => {
    expect(THEME_NAMES.slice(0, 7)).toEqual(["dark", "steel", "ember", "violet", "light", "sky", "blossom"]);
    const crazy = ["grafit", "bursztyn", "lupek", "zeszyt", "beton", "kontrast", "granat", "szwajcar", "talerze"];
    expect(THEME_NAMES.slice(7)).toEqual(crazy.flatMap((n) => [`${n}-dark`, `${n}-light`]));
    expect(Object.keys(themes).sort()).toEqual([...THEME_NAMES].sort());
  });

  it("gives every theme an identical key set", () => {
    const keysOf = (o: object) => Object.keys(o).sort().join(",");
    const ref = themes.dark;
    for (const name of THEME_NAMES) {
      const t = themes[name];
      expect(keysOf(t)).toBe(keysOf(ref));
      expect(keysOf(t.colors)).toBe(keysOf(ref.colors));
      expect(t.name).toBe(name);
      expect(t.shadowElevated.length).toBeGreaterThan(0);
    }
  });

  it("marks the four dark classic themes and every -dark crazy theme as dark", () => {
    const dark = THEME_NAMES.filter((n) => themes[n].isDark);
    expect(dark).toEqual(["dark", "steel", "ember", "violet", ...THEME_NAMES.filter((n) => n.endsWith("-dark"))]);
  });

  it("keeps the :root shape defaults in the classic themes", () => {
    for (const name of THEME_NAMES.slice(0, 7)) {
      const t = themes[name];
      expect(t.display).toEqual({ family: "Barlow", weight: 700, transform: "none" });
      expect(t.radii).toEqual({ sm: 8, md: 12, lg: 16, tile: 12 });
      expect(t.cardBorderWidth).toBe(1);
      expect(t.band).toBeNull();
      expect(t.textureDot).toBeNull();
      for (const tile of t.tiles) expect(tile).toEqual({ bg: t.colors.surface2, fg: t.colors.text, label: t.colors.textSub, own: t.colors.a2 });
      expect(t.icon).toEqual({ stroke: null, cap: "round", join: "round" });
      expect(t.button).toEqual({ radius: null, transform: "none", tracking: 0, font: "body", shadow: [], borderWidth: 0 });
      expect(t.nav).toEqual({ style: "float", indicator: "color" });
      expect(t.tabs).toBe("pill");
      expect(t.iconSet).toBe("default");
      // Classic display text stays exactly what it was.
      expect(displayFontFamily(t.display, 800)).toBe(pwaBarlow[800]);
    }
  });

  it("carries the crazy shape tokens, a hard shadow, the band and the texture", () => {
    expect(themes["kontrast-light"].shadow).toEqual([{ offsetX: 2, offsetY: 2, blurRadius: 0, spreadRadius: 0, color: "rgba(0, 0, 0, 1)" }]);
    expect(themes["kontrast-light"].display).toEqual({ family: "Inter Tight", weight: 800, transform: "none" });
    expect(themes["kontrast-light"].cardBorderWidth).toBe(1.5);
    expect(themes["granat-dark"].band).toEqual(["#FF6FB5", "#4FE3C1", "#FFD34E"]);
    expect(themes["granat-dark"].radii.sm).toBe(999);
    expect(THEME_NAMES.some((n) => themes[n].textureDot !== null)).toBe(true);
    expect(themes["beton-dark"].button.shadow).toEqual([{ offsetX: 0, offsetY: -3, blurRadius: 0, spreadRadius: 0, color: "rgba(0, 0, 0, 0.35)", inset: true }]);
    expect(themes["kontrast-light"].button).toMatchObject({ radius: 10, borderWidth: 1.5, font: "display" });
    expect(themes["lupek-dark"]).toMatchObject({ icon: { stroke: 2, cap: "round" }, nav: { style: "float", indicator: "dot" }, tabs: "underline" });
    expect(themes["talerze-light"].nav.indicator).toBe("plates");
    expect(["grafit", "bursztyn", "zeszyt", "beton", "lupek", "szwajcar"].map((n) => themes[`${n}-dark` as GeneratedThemeName].iconSet)).toEqual(["default", "pixel", "sketch", "solid", "duotone", "geometric"]);
  });

  it("maps every display font to a loaded font asset", () => {
    for (const name of THEME_NAMES) {
      const family = displayFontFamily(themes[name].display, 700);
      expect(Object.keys(fontAssets)).toContain(family);
      if (themes[name].display.family !== "Barlow") expect(family).not.toBe(pwaBarlow[700]);
    }
  });

  it("resolves derived CSS values to explicit RN values", () => {
    expect(themes.dark.colors.tagBg).toBe(themes.dark.colors.surface2);
    expect(themes.dark.shadow).toEqual([]);
    expect(themes.light.shadow[0]).toEqual({ offsetX: 0, offsetY: 1, blurRadius: 2, spreadRadius: 0, color: "rgba(0, 0, 0, 0.05)" });
    for (const name of THEME_NAMES) {
      for (const value of Object.values(themes[name].colors)) {
        expect(value).toMatch(/^(#[0-9A-Fa-f]{6}|rgba\()/);
      }
    }
  });
});
