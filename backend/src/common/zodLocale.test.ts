import { describe, expect, it } from "vitest";
import { z } from "zod";
import "./zodLocale";
import { pushSchema } from "../modules/sync/sync.schema";
import { createPlanSchema } from "../modules/plan/plan.schema";

describe("zod messages are Polish", () => {
  it("default zod messages use the Polish locale", () => {
    const r = z.string().safeParse(5);
    expect(r.success).toBe(false);
    expect(r.error!.issues[0]!.message).not.toMatch(/Invalid|expected/);
  });

  it("explicit schema messages are Polish", () => {
    const r = createPlanSchema.safeParse({ body: { name: "ab", exerciseIds: [], isPublic: false } });
    const messages = r.error!.issues.map((i) => i.message);
    expect(messages).toContain("Nazwa musi mieć co najmniej 3 znaki");
    expect(messages).toContain("Dodaj co najmniej jedno ćwiczenie");
  });

  it("push envelope message is Polish", () => {
    const r = pushSchema.safeParse({ body: { deviceId: "d", ops: [] } });
    expect(r.error!.issues[0]!.message).toBe("Wymagana jest co najmniej jedna operacja");
  });
});
