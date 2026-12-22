import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe.each(["bursztyn", "grafit", "granat", "talerze"])("skin %s", (name) => {
  const css = readFileSync(join(__dirname, `${name}.css`), "utf8");

  it("keeps the timer small enough for the workout's top bar: it shares one row with the name (ADR 076)", () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\.gg-timer\b/.test(m[1]));
    expect(rules.length).toBeGreaterThan(0);
    for (const [, selector, body] of rules) {
      expect(selector).not.toContain("gg-timer-card");
      expect(Number(/font-size:\s*(\d+)px/.exec(body)?.[1] ?? 0)).toBeLessThanOrEqual(28);
      expect(body).not.toMatch(/(^|\s)(width|height):/);
    }
  });
});
