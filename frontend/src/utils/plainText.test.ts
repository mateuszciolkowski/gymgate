import { expect, it } from "vitest";
import { noDashes } from "./plainText";

it("a long dash becomes a comma; a hyphen stays", () => {
  expect(noDashes("Na maszynie — izolacja")).toBe("Na maszynie, izolacja");
  expect(noDashes("Push-pull, 8-12 powt.")).toBe("Push-pull, 8-12 powt.");
});
