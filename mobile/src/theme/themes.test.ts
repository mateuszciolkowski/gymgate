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

  it("contains the 8 classic PWA themes, then the 8 calm (ADR 082) and the 8 crazy ones (ADR 032)", () => {
    expect(THEME_NAMES.slice(0, 8)).toEqual(["dark", "steel", "ember", "violet", "light", "sky", "blossom", "ember-light"]);
    const paired = ["kreda", "las", "piernik", "fiord", "grafit", "bursztyn", "granat", "talerze"];
    expect(THEME_NAMES.slice(8)).toEqual(paired.flatMap((n) => [`${n}-dark`, `${n}-light`]));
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

  it("marks the four dark classic themes and every -dark theme as dark", () => {
    const dark = THEME_NAMES.filter((n) => themes[n].isDark);
    expect(dark).toEqual(["dark", "steel", "ember", "violet", ...THEME_NAMES.filter((n) => n.endsWith("-dark"))]);
  });

  it("keeps the :root shape defaults in the classic themes", () => {
    for (const name of THEME_NAMES.slice(0, 8)) {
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

  it("keeps the calm themes in DM Sans, flat and without bands (ADR 082)", () => {
    for (const name of THEME_NAMES.slice(8, 16)) {
      const t = themes[name];
      expect(t.display).toEqual(themes.dark.display);
      expect(t.button).toEqual(themes.dark.button);
      expect(t.band).toBeNull();
      expect(t.textureDot).toBeNull();
      expect(t.cardShadow).toEqual([]);
      expect(t.colors.activeBorder).not.toBe(t.colors.a1);
    }
  });

  it("carries the crazy shape tokens, the band and the texture", () => {
    expect(themes["grafit-light"].display).toEqual({ family: "Barlow Condensed", weight: 800, transform: "uppercase" });
    expect(themes["grafit-light"].cardBorderWidth).toBe(1);
    expect(themes["granat-dark"].band).toEqual(["#FF6FB5", "#4FE3C1", "#FFD34E"]);
    expect(themes["granat-dark"].radii.sm).toBe(999);
    expect(THEME_NAMES.some((n) => themes[n].textureDot !== null)).toBe(true);
    expect(themes["grafit-dark"].button).toMatchObject({ radius: 10, borderWidth: 0, font: "display" });
    expect(themes["granat-dark"]).toMatchObject({ icon: { stroke: 2.25, cap: "round" }, nav: { style: "float", indicator: "dot" }, tabs: "pill" });
    expect(themes["talerze-light"].nav.indicator).toBe("plates");
    expect(["grafit", "bursztyn", "talerze", "granat"].map((n) => themes[`${n}-dark` as GeneratedThemeName].iconSet)).toEqual(["default", "pixel", "solid", "duotone"]);
  });

  it("has no glow and no gradient-like effects in Bursztyn (ADR 042)", () => {
    for (const n of ["bursztyn-dark", "bursztyn-light"] as const) {
      expect(themes[n].shadow).toEqual([]);
      expect(themes[n].button.shadow).toEqual([]);
      expect(themes[n].colors.activeGlow).toMatch(/, 0\)$/);
    }
  });

  it("keeps Grafit dark near black (ADR 042)", () => {
    expect(themes["grafit-dark"].colors).toMatchObject({ bg: "#0A0A0A", surface: "#121212", surface2: "#1A1A1A", surface3: "#232323" });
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

  it("keeps the text on activeBorder and the 'added' colour readable in every theme (WCAG 1.4.3)", () => {
    const luminance = (hex: string) =>
      [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const name of THEME_NAMES) {
      const c = themes[name].colors;
      expect([name, contrast(c.onActive, c.activeBorder) >= 4.5]).toEqual([name, true]);
      for (const ground of [c.surface, c.surface2]) expect([name, ground, contrast(c.success, ground) >= 4.5]).toEqual([name, ground, true]);
    }
  });
});
