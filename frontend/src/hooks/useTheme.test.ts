import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VALID_THEMES } from "./useTheme";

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

describe("themes", () => {
  it.each(VALID_THEMES)("%s: text and button labels reach 4.5:1", (theme) => {
    for (const fg of ["text", "text-sub", "text-muted", "a2"])
      for (const bg of ["bg", "surface", "surface2"])
        expect(contrast(token(theme, fg), token(theme, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    for (const bg of ["btn-bg", "btn-hover", "a1"])
      expect(contrast(token(theme, "on-accent"), token(theme, bg)), `label on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});
