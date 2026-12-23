import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CUSTOM_ACCENTS, customThemeColors } from "@/utils/customTheme";
import { CALM_THEMES, CRAZY_THEMES, VALID_THEMES, isDarkTheme, resolveTheme, themeClasses } from "./useTheme";

const css = readFileSync(join(__dirname, "../index.css"), "utf8");

function token(theme: string, name: string) {
  const block = css.slice(css.indexOf(theme === "dark" ? ":root, .dark {" : `\n.${theme} {`));
  return new RegExp(`--gg-${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(block)![1];
}
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function expectReadable(tok: (name: string) => string) {
  for (const fg of ["text", "text-sub", "text-muted", "a2"])
    for (const bg of ["bg", "surface", "surface2"])
      expect(contrast(tok(fg), tok(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  for (const bg of ["btn-bg", "btn-hover", "a1"])
    expect(contrast(tok("on-accent"), tok(bg)), `label on ${bg}`).toBeGreaterThanOrEqual(4.5);
}

const CLASSIC: string[] = ["dark", "steel", "ember", "violet", "light", "sky", "blossom", "ember-light"];

describe("themes", () => {
  // `custom` has no index.css block: its colours are derived at run time (tested below).
  it.each(VALID_THEMES.filter((t) => t !== "custom"))("%s: text and button labels reach 4.5:1", (theme) => {
    expectReadable((name) => token(theme, name));
  });

  it.each(VALID_THEMES.filter((t) => t !== "custom"))("%s: a record reads on its own background and on a card", (theme) => {
    const medal = new RegExp(`--gg-medal:\\s*(var|#)`).exec(css.slice(css.indexOf(theme === "dark" ? ":root, .dark {" : `\n.${theme} {`)))![1] === "var" ? token(theme, "record-text") : token(theme, "medal");
    for (const ground of ["surface", "surface2"]) expect(contrast(medal, token(theme, ground))).toBeGreaterThanOrEqual(4.5);
    if (CLASSIC.includes(theme)) expect(contrast(medal, token(theme, "medal-bg"))).toBeGreaterThanOrEqual(4.5);
  });

  const combos = CUSTOM_ACCENTS.flatMap((a) =>
    (["dark", "light"] as const).flatMap((mode) => [true, false].map((tinted) => ({ accent: a.hex, mode, tinted }))),
  );
  it.each(combos)("custom $accent $mode tinted=$tinted: text and button labels reach 4.5:1", (settings) => {
    const colors = customThemeColors(settings) as Record<string, string>;
    expectReadable((name) => colors[name]);
  });
});

describe("crazy themes (ADR 032)", () => {
  it.each(CRAZY_THEMES)("%s is stored as itself and has its own block", (theme) => {
    expect(resolveTheme(theme)).toBe(theme);
    expect(css).toContain(`\n.${theme} {`);
    expect(isDarkTheme(theme)).toBe(theme.endsWith("-dark"));
  });

  it("the classic themes keep the default shape tokens from :root", () => {
    for (const theme of ["steel", "ember", "violet", "light", "sky", "blossom", "ember-light"]) {
      const start = css.indexOf(`\n.${theme} {`);
      const block = css.slice(start, css.indexOf("}", start));
      expect(block, theme).not.toMatch(/--gg-(font-display|radius|card-border|display-transform|tile\d|band|texture)/);
    }
    const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
    expect(root).toMatch(/--gg-font-display:\s*'Barlow'/);
    expect(root).toMatch(/--gg-card-border-width:\s*1px/);
    expect(root).toMatch(/--gg-band:\s*none/);
    expect(root).toMatch(/--gg-texture-dot:\s*none/);
  });
});

describe("calm themes (ADR 082)", () => {
  it.each(CALM_THEMES)("%s: own block, DM Sans, coloured surfaces and a running-workout colour that is not the accent", (theme) => {
    expect(resolveTheme(theme)).toBe(theme);
    expect(isDarkTheme(theme)).toBe(theme.endsWith("-dark"));
    expect(themeClasses(theme)).toBe(theme);
    const start = css.indexOf(`\n.${theme} {`);
    expect(css.slice(start, css.indexOf("}", start))).not.toMatch(/--gg-(font|display|btn-font|btn-transform|band|texture)/);
    expect(token(theme, "active-border")).not.toBe(token(theme, "a1"));
    for (const ground of ["surface", "surface2"])
      for (const fg of ["success", "error"]) expect(contrast(token(theme, fg), token(theme, ground)), `${fg} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  });
});
