import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { THEME_NAMES, themes } from "./themes.generated";

const root = join(__dirname, "../..");

describe("generated themes", () => {
  it("is up to date with frontend/src/index.css", () => {
    expect(() =>
      execFileSync(process.execPath, [join(root, "tools/gen-themes.mjs"), "--check"], {
        stdio: "pipe",
      }),
    ).not.toThrow();
  });

  it("contains the 7 PWA themes", () => {
    expect([...THEME_NAMES].sort()).toEqual(["blossom", "dark", "ember", "light", "sky", "steel", "violet"]);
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

  it("marks the four dark and three light themes", () => {
    const dark = THEME_NAMES.filter((n) => themes[n].isDark);
    expect(dark).toEqual(["dark", "steel", "ember", "violet"]);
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
