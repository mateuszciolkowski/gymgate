import { describe, expect, it } from "vitest";
import {
  createPlanSchema,
  updatePlanSchema,
  listPlansSchema,
  getPlanSchema,
  duplicatePlanSchema,
} from "./plan.schema.js";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-9222-222222222222";

describe("plan.schema", () => {
  describe("createPlanSchema", () => {
    it("akceptuje poprawny plan i domyśla isPublic=false", () => {
      const res = createPlanSchema.safeParse({
        body: { name: "Push Day", exerciseIds: [UUID_A] },
      });
      expect(res.success).toBe(true);
      if (res.success) expect(res.data.body.isPublic).toBe(false);
    });

    it("odrzuca zbyt krótką nazwę (<3)", () => {
      const res = createPlanSchema.safeParse({
        body: { name: "ab", exerciseIds: [UUID_A] },
      });
      expect(res.success).toBe(false);
    });

    it("odrzuca pustą listę ćwiczeń", () => {
      const res = createPlanSchema.safeParse({
        body: { name: "Plan", exerciseIds: [] },
      });
      expect(res.success).toBe(false);
    });

    it("odrzuca zduplikowane exerciseIds", () => {
      const res = createPlanSchema.safeParse({
        body: { name: "Plan", exerciseIds: [UUID_A, UUID_A] },
      });
      expect(res.success).toBe(false);
    });

    it("akceptuje różne uuid i isPublic=true", () => {
      const res = createPlanSchema.safeParse({
        body: { name: "Plan", exerciseIds: [UUID_A, UUID_B], isPublic: true },
      });
      expect(res.success).toBe(true);
    });
  });

  describe("updatePlanSchema", () => {
    it("wymaga uuid w params.id", () => {
      const res = updatePlanSchema.safeParse({
        params: { id: "bad" },
        body: { name: "Renamed" },
      });
      expect(res.success).toBe(false);
    });

    it("akceptuje częściową aktualizację", () => {
      const res = updatePlanSchema.safeParse({
        params: { id: UUID_A },
        body: { isPublic: true },
      });
      expect(res.success).toBe(true);
    });
  });

  describe("audience (ADR 060)", () => {
    it("takes MALE, FEMALE or UNISEX and rejects anything else", () => {
      const body = (audience: unknown) => ({ params: { id: UUID_A }, body: { audience } });
      expect(updatePlanSchema.safeParse(body("FEMALE")).success).toBe(true);
      expect(updatePlanSchema.safeParse(body("KIDS")).success).toBe(false);
      expect(updatePlanSchema.safeParse(body(null)).success).toBe(false);
      expect(createPlanSchema.safeParse({ body: { name: "Plan", exerciseIds: [UUID_A], audience: "UNISEX" } }).success).toBe(true);
    });
  });

  describe("listPlansSchema", () => {
    it("domyślny tab = 'mine'", () => {
      const res = listPlansSchema.safeParse({ query: {} });
      expect(res.success).toBe(true);
      if (res.success) expect(res.data.query.tab).toBe("mine");
    });

    it("odrzuca nieznany tab", () => {
      expect(listPlansSchema.safeParse({ query: { tab: "weird" } }).success).toBe(false);
    });
  });

  describe("getPlanSchema", () => {
    it("wymaga uuid", () => {
      expect(getPlanSchema.safeParse({ params: { id: UUID_A } }).success).toBe(true);
      expect(getPlanSchema.safeParse({ params: { id: "x" } }).success).toBe(false);
    });
  });

  describe("duplicatePlanSchema (#402)", () => {
    it("takes no body, an empty one, or a trimmed name of 3 to 100 characters", () => {
      const parse = (body: unknown) => duplicatePlanSchema.safeParse({ params: { id: UUID_A }, body });
      expect(parse(undefined).success).toBe(true);
      expect(parse({}).success).toBe(true);
      const named = parse({ name: "  Mój FBW  " });
      expect(named.success && named.data.body?.name).toBe("Mój FBW");
      expect(parse({ name: "ab" }).success).toBe(false);
      expect(parse({ name: "x".repeat(101) }).success).toBe(false);
    });
  });

  describe("supersetGroups (#341)", () => {
    it("accepts a pair sharing one group, and an empty object", () => {
      const ok = (supersetGroups: Record<string, string>) =>
        createPlanSchema.safeParse({ body: { name: "Push Day", exerciseIds: [UUID_A, UUID_B], supersetGroups } }).success;
      expect(ok({ [UUID_A]: "g", [UUID_B]: "g" })).toBe(true);
      expect(ok({})).toBe(true);
    });
    it("rejects a single, a key outside the plan and an empty group id", () => {
      const ok = (supersetGroups: Record<string, string>) =>
        createPlanSchema.safeParse({ body: { name: "Push Day", exerciseIds: [UUID_A, UUID_B], supersetGroups } }).success;
      expect(ok({ [UUID_A]: "g" })).toBe(false);
      expect(ok({ [UUID_A]: "g", "33333333-3333-4333-8333-333333333333": "g" })).toBe(false);
      expect(ok({ [UUID_A]: "", [UUID_B]: "" })).toBe(false);
    });
  });

  describe("alternatives (#295)", () => {
    const UUID_C = "33333333-3333-4333-8333-333333333333";
    const UUID_D = "44444444-4444-4444-8444-444444444444";
    it("accepts up to two alternatives per plan exercise", () => {
      const res = createPlanSchema.safeParse({ body: { name: "Push Day", exerciseIds: [UUID_A], alternatives: { [UUID_A]: [UUID_B, UUID_C] } } });
      expect(res.success).toBe(true);
    });
    it("rejects a third alternative, a repeat, itself and a key outside the plan", () => {
      const bad = [
        { [UUID_A]: [UUID_B, UUID_C, UUID_D] },
        { [UUID_A]: [UUID_B, UUID_B] },
        { [UUID_A]: [UUID_A] },
        { [UUID_B]: [UUID_C] },
      ];
      for (const alternatives of bad) {
        expect(createPlanSchema.safeParse({ body: { name: "Push Day", exerciseIds: [UUID_A], alternatives } }).success).toBe(false);
      }
    });
    it("update accepts alternatives without exerciseIds", () => {
      const res = updatePlanSchema.safeParse({ params: { id: UUID_A }, body: { alternatives: { [UUID_B]: [UUID_C] } } });
      expect(res.success).toBe(true);
    });
  });
});

describe("plan day fields (ADR 065)", () => {
  const base = { name: "FBW Kobieta - Trening A", exerciseIds: ["11111111-1111-4111-8111-111111111111"] };
  it("takes the md5 group key of a built-in plan (not a v4 UUID), clears with null, caps the names", () => {
    const programId = "f82ec937-e918-e8c4-3deb-1e2e402ead4f";
    expect(updatePlanSchema.safeParse({ params: { id: base.exerciseIds[0] }, body: { programId, programName: "FBW Kobieta", dayName: "Trening A", dayOrder: 0 } }).success).toBe(true);
    expect(updatePlanSchema.safeParse({ params: { id: base.exerciseIds[0] }, body: { programId: null, programName: null, dayName: null, dayOrder: null } }).success).toBe(true);
    expect(createPlanSchema.safeParse({ body: { ...base, dayName: "x".repeat(41) } }).success).toBe(false);
    expect(createPlanSchema.safeParse({ body: { ...base, programId: "" } }).success).toBe(false);
  });
  it("dayOptional is a boolean, never null (ADR 070)", () => {
    const id = base.exerciseIds[0];
    expect(updatePlanSchema.safeParse({ params: { id }, body: { dayOptional: true } }).success).toBe(true);
    expect(updatePlanSchema.safeParse({ params: { id }, body: { dayOptional: null } }).success).toBe(false);
    expect(createPlanSchema.safeParse({ body: { ...base, dayOptional: false } }).success).toBe(true);
  });
});
