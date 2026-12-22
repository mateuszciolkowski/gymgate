import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockRes } from "../../test/mockResponse.js";
import { ForbiddenError, NotFoundError, ConflictError } from "../../common/errors.js";

const serviceMethods = {
  getAllPlans: vi.fn(),
  getPlanById: vi.fn(),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
  deletePlan: vi.fn(),
  duplicatePlan: vi.fn(),
  favoritePlan: vi.fn(),
  unfavoritePlan: vi.fn(),
};

vi.mock("./plan.service.js", () => ({
  PlanService: vi.fn(function () {
    return serviceMethods;
  }),
}));

// Writes run in the user-row transaction; the controller test has no database.
vi.mock("../../config/txContext.js", () => ({ runInUserTx: (_userId: string, fn: () => unknown) => fn() }));

import { PlanController } from "./plan.controller.js";

const makeReq = (overrides: Record<string, unknown> = {}) =>
  ({ params: {}, body: {}, query: {}, ...overrides }) as any;

describe("PlanController", () => {
  let controller: PlanController;

  beforeEach(() => {
    vi.clearAllMocks();
    controller = new PlanController();
  });

  it("getAll: domyślny tab 'mine', zwraca count", async () => {
    serviceMethods.getAllPlans.mockResolvedValue([{ id: "p1" }]);
    const res = createMockRes();

    await controller.getAll(makeReq({ userId: "u1" }), res);

    expect(serviceMethods.getAllPlans).toHaveBeenCalledWith("mine", "u1");
    expect(res.body).toEqual({ success: true, data: [{ id: "p1" }], count: 1 });
  });

  it("getAll: respektuje query.tab", async () => {
    serviceMethods.getAllPlans.mockResolvedValue([]);
    const res = createMockRes();

    await controller.getAll(makeReq({ userId: "u1", query: { tab: "community" } }), res);

    expect(serviceMethods.getAllPlans).toHaveBeenCalledWith("community", "u1");
  });

  it("getById: NotFoundError -> 404", async () => {
    serviceMethods.getPlanById.mockRejectedValue(new NotFoundError("Nie znaleziono planu"));
    const res = createMockRes();

    await controller.getById(makeReq({ params: { id: "p1" }, userId: "u1" }), res);

    expect(res.statusCode).toBe(404);
  });

  it("create: 201 z danymi", async () => {
    serviceMethods.createPlan.mockResolvedValue({ id: "p1" });
    const res = createMockRes();

    await controller.create(makeReq({ body: { name: "Plan" }, userId: "u1", userIsAdmin: true }), res);

    expect(serviceMethods.createPlan).toHaveBeenCalledWith({ name: "Plan" }, "u1", true);
    expect(res.statusCode).toBe(201);
  });

  it("create: ForbiddenError gdy isGlobal=true i brak admina", async () => {
    const res = createMockRes();

    await controller.create(makeReq({ body: { name: "Global Plan", isGlobal: true }, userId: "u1", userIsAdmin: false }), res);

    expect(res.statusCode).toBe(403);
    expect(serviceMethods.createPlan).not.toHaveBeenCalled();
  });

  it("create: ConflictError -> 409", async () => {
    serviceMethods.createPlan.mockRejectedValue(
      new ConflictError("Plan o tej nazwie już istnieje"),
    );
    const res = createMockRes();

    await controller.create(makeReq({ body: {}, userId: "u1" }), res);

    expect(res.statusCode).toBe(409);
  });

  it("update: ForbiddenError -> 403", async () => {
    serviceMethods.updatePlan.mockRejectedValue(
      new ForbiddenError("Możesz edytować tylko własne plany"),
    );
    const res = createMockRes();

    await controller.update(makeReq({ params: { id: "p1" }, body: {}, userId: "u1" }), res);

    expect(res.statusCode).toBe(403);
  });

  it("delete: 204", async () => {
    serviceMethods.deletePlan.mockResolvedValue(undefined);
    const res = createMockRes();

    await controller.delete(makeReq({ params: { id: "p1" }, userId: "u1" }), res);

    expect(serviceMethods.deletePlan).toHaveBeenCalledWith("p1", "u1", undefined);
    expect(res.statusCode).toBe(204);
  });

  it("duplicate: 201", async () => {
    serviceMethods.duplicatePlan.mockResolvedValue({ id: "p2" });
    const res = createMockRes();

    await controller.duplicate(makeReq({ params: { id: "p1" }, userId: "u1" }), res);

    expect(res.statusCode).toBe(201);
    expect(serviceMethods.duplicatePlan).toHaveBeenCalledWith("p1", "u1", undefined, undefined, { programId: undefined, programName: undefined });
  });

  it("duplicate: passes the name the user gave the copy (#402)", async () => {
    serviceMethods.duplicatePlan.mockResolvedValue({ id: "p2" });
    const res = createMockRes();

    await controller.duplicate(makeReq({ params: { id: "p1" }, userId: "u1", body: { name: "Mój FBW" } }), res);

    expect(serviceMethods.duplicatePlan).toHaveBeenCalledWith("p1", "u1", "Mój FBW", undefined, {
      programId: undefined,
      programName: undefined,
    });
    expect(res.statusCode).toBe(201);
  });

  it("duplicate: a day copied with the whole plan joins the new group (ADR 065)", async () => {
    serviceMethods.duplicatePlan.mockResolvedValue({ id: "p2" });
    const res = createMockRes();
    const body = { name: "Mój FBW - Trening A", programId: "11111111-1111-4111-8111-111111111111", programName: "Mój FBW" };

    await controller.duplicate(makeReq({ params: { id: "p1" }, userId: "u1", body }), res);

    expect(serviceMethods.duplicatePlan).toHaveBeenCalledWith("p1", "u1", "Mój FBW - Trening A", undefined, {
      programId: body.programId,
      programName: "Mój FBW",
    });
  });

  it("favorite: 200 success", async () => {
    serviceMethods.favoritePlan.mockResolvedValue(undefined);
    const res = createMockRes();

    await controller.favorite(makeReq({ params: { id: "p1" }, userId: "u1" }), res);

    expect(res.body).toEqual({ success: true });
  });

  it("unfavorite: 204", async () => {
    serviceMethods.unfavoritePlan.mockResolvedValue(undefined);
    const res = createMockRes();

    await controller.unfavorite(makeReq({ params: { id: "p1" }, userId: "u1" }), res);

    expect(res.statusCode).toBe(204);
  });
});
