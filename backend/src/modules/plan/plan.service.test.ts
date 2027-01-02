import { describe, it, expect, vi, beforeEach } from "vitest";
import { PlanService } from "./plan.service.js";

vi.mock("./plan.repository.js", () => {
  return {
    PlanRepository: vi.fn(function () {
      return {
        findAll: vi.fn(),
        findById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        findExercisesByIds: vi.fn(),
        findByCreatorAndName: vi.fn(),
        addFavorite: vi.fn(),
        removeFavorite: vi.fn(),
        findVersions: vi.fn(),
        findPlanWorkouts: vi.fn().mockResolvedValue([]),
        startNewVersion: vi.fn(),
        findMergedPlan: vi.fn().mockResolvedValue(null),
      };
    }),
  };
});

const exerciseStub = (
  id: string,
  creatorUserId: string | null = "1",
  name = `ex-${id}`,
) => ({ id, name, creatorUserId });

describe("PlanService", () => {
  let service: PlanService;
  let mockRepo: any;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PlanService();
    mockRepo = (service as any).repository;
  });

  describe("planForNewWorkout", () => {
    it("caps a sent version at the plan's current one", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p1", creatorUserId: null, isPublic: true, currentVersion: 2, outsideGoal: true });
      expect(await service.planForNewWorkout("p1", "u1", 5)).toEqual({ planId: "p1", version: 2, outsideGoal: true });
      expect(await service.planForNewWorkout("p1", "u1", 1)).toEqual({ planId: "p1", version: 1, outsideGoal: true });
      expect(await service.planForNewWorkout("p1", "u1")).toEqual({ planId: "p1", version: 2, outsideGoal: true });
    });

    it("resolves a built-in plan merged away by #338 to the merged plan and its version", async () => {
      mockRepo.findById.mockResolvedValue(null);
      mockRepo.findMergedPlan.mockResolvedValue({ planId: "fbw", version: 1 });
      expect(await service.planForNewWorkout("fbw-v1", "u1", null)).toEqual({ planId: "fbw", version: 1, outsideGoal: false });
    });

    it("still rejects an unknown plan", async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.planForNewWorkout("nope", "u1")).rejects.toThrow("Nie znaleziono planu");
    });
  });

  describe("createPlan", () => {
    it("creates plan when exercises exist and name is free", async () => {
      const exerciseIds = ["e1", "e2"];
      mockRepo.findExercisesByIds.mockResolvedValue([
        exerciseStub("e1"),
        exerciseStub("e2"),
      ]);
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "p1" });

      const result = await service.createPlan(
        { name: "My plan", exerciseIds, isPublic: false },
        "user-1",
      );

      expect(mockRepo.create).toHaveBeenCalledWith({
        name: "My plan",
        creatorUserId: "user-1",
        isPublic: false,
        exerciseIds,
      });
      expect(result).toEqual({ id: "p1" });
    });

    it("rejects when some exercises do not exist", async () => {
      mockRepo.findExercisesByIds.mockResolvedValue([exerciseStub("e1")]);

      await expect(
        service.createPlan(
          { name: "X", exerciseIds: ["e1", "e2"], isPublic: false },
          "user-1",
        ),
      ).rejects.toThrow(/Nie znaleziono ćwiczeń.*e2/);
    });

    it("rejects when isPublic=true and any exercise is private", async () => {
      const exerciseIds = ["e1", "e2"];
      mockRepo.findExercisesByIds.mockResolvedValue([
        exerciseStub("e1", "1", "global ok"),
        exerciseStub("e2", "user-X", "private one"),
      ]);
      mockRepo.findByCreatorAndName.mockResolvedValue(null);

      await expect(
        service.createPlan(
          { name: "Public", exerciseIds, isPublic: true },
          "user-1",
        ),
      ).rejects.toThrow(/prywatne ćwiczenia.*private one/);
    });

    it("allows isPublic=true with built-in user (id=1) and null creator exercises", async () => {
      const exerciseIds = ["e1", "e2"];
      mockRepo.findExercisesByIds.mockResolvedValue([
        exerciseStub("e1", null),
        exerciseStub("e2", "1"),
      ]);
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "p1" });

      await service.createPlan(
        { name: "Public", exerciseIds, isPublic: true },
        "user-1",
      );

      expect(mockRepo.create).toHaveBeenCalled();
    });

    it("rejects duplicate plan name per user", async () => {
      mockRepo.findExercisesByIds.mockResolvedValue([exerciseStub("e1")]);
      mockRepo.findByCreatorAndName.mockResolvedValue({ id: "existing" });

      await expect(
        service.createPlan(
          { name: "Dup", exerciseIds: ["e1"], isPublic: false },
          "user-1",
        ),
      ).rejects.toThrow("Plan o tej nazwie już istnieje");
    });
  });

  describe("audience (ADR 060)", () => {
    beforeEach(() => {
      mockRepo.findExercisesByIds.mockResolvedValue([exerciseStub("e1", null)]);
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "p1" });
      mockRepo.update.mockResolvedValue({ id: "p1" });
    });

    it("stores it on a built-in plan an admin creates", async () => {
      await service.createPlan({ name: "Plan", exerciseIds: ["e1"], isPublic: true, isGlobal: true, audience: "FEMALE" }, "admin", true);
      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ creatorUserId: null, audience: "FEMALE" }));
    });

    it("stores it on an own plan too", async () => {
      await service.createPlan({ name: "Plan", exerciseIds: ["e1"], isPublic: false, audience: "FEMALE" }, "user-1");
      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ creatorUserId: "user-1", audience: "FEMALE" }));
    });

    it("updates a built-in plan's audience for an admin, and keeps it when absent", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p1", creatorUserId: null, isPublic: true, name: "p", items: [] });
      await service.updatePlan("p1", { audience: "MALE" }, "admin", true);
      expect(mockRepo.update).toHaveBeenLastCalledWith("p1", { audience: "MALE" }, "admin");
      await service.updatePlan("p1", {}, "admin", true);
      expect(mockRepo.update).toHaveBeenLastCalledWith("p1", {}, "admin");
    });

    it("the owner changes it on an own plan; nobody else can", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p1", creatorUserId: "owner", isPublic: false, name: "p", items: [] });
      await service.updatePlan("p1", { audience: "MALE" }, "owner");
      expect(mockRepo.update).toHaveBeenCalledWith("p1", { audience: "MALE" }, "owner");
      await expect(service.updatePlan("p1", { audience: "MALE" }, "intruder")).rejects.toThrow(/własne/);
    });
  });

  describe("updatePlan", () => {
    it("an admin's own plan stays private on save, also when it was a ready one", async () => {
      const ready = { id: "p1", creatorUserId: null, isPublic: true, name: "p", items: [] };
      mockRepo.findById.mockResolvedValue({ ...ready, creatorUserId: "admin", isPublic: false });
      await service.updatePlan("p1", { isGlobal: false, isPublic: false }, "admin", true);
      expect(mockRepo.update).toHaveBeenLastCalledWith("p1", { creatorUserId: "admin", isPublic: false }, "admin");
      mockRepo.findById.mockResolvedValue(ready);
      await service.updatePlan("p1", { isGlobal: false }, "admin", true);
      expect(mockRepo.update).toHaveBeenLastCalledWith("p1", { creatorUserId: "admin", isPublic: false }, "admin");
      mockRepo.findExercisesByIds.mockResolvedValue([]);
      await service.updatePlan("p1", { isGlobal: true }, "admin", true);
      expect(mockRepo.update).toHaveBeenLastCalledWith("p1", { creatorUserId: null, isPublic: true }, "admin");
    });

    it("rejects when caller is not the owner", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "owner",
        isPublic: false,
        items: [{ exerciseId: "e1", orderInPlan: 0 }],
      });

      await expect(
        service.updatePlan("p1", { name: "x" }, "intruder"),
      ).rejects.toThrow(/własne/);
    });

    it("empty body does not fetch exercises or change items", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "owner",
        isPublic: false,
        name: "My Plan",
        items: [{ exerciseId: "e1", orderInPlan: 0 }],
      });
      mockRepo.update.mockResolvedValue({ id: "p1" });

      await service.updatePlan("p1", {}, "owner");

      expect(mockRepo.findExercisesByIds).not.toHaveBeenCalled();
      expect(mockRepo.update).toHaveBeenCalledWith("p1", {}, "owner");
    });

    it("maps a version-number race (P2002 on planId+version) to a retry message, not a name clash", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "owner",
        isPublic: false,
        name: "p",
        items: [],
      });
      mockRepo.update.mockRejectedValue({ code: "P2002", meta: { target: ["planId", "version"] } });

      await expect(service.updatePlan("p1", {}, "owner")).rejects.toThrow(/spróbuj ponownie/);
    });

    it("rejects switching to public when current items are private", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "owner",
        isPublic: false,
        name: "p",
        items: [{ exerciseId: "e1", orderInPlan: 0 }],
      });
      mockRepo.findExercisesByIds.mockResolvedValue([
        exerciseStub("e1", "owner", "private"),
      ]);

      await expect(
        service.updatePlan("p1", { isPublic: true }, "owner"),
      ).rejects.toThrow(/prywatne ćwiczenia/);
    });
  });

  describe("deletePlan", () => {
    it("rejects when caller is not the owner", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "owner",
        items: [],
      });

      await expect(service.deletePlan("p1", "intruder")).rejects.toThrow(
        /własne/,
      );
    });

    it("deletes when caller owns plan", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "owner",
        items: [],
      });
      mockRepo.delete.mockResolvedValue({});

      await service.deletePlan("p1", "owner");

      expect(mockRepo.delete).toHaveBeenCalledWith("p1");
    });
  });

  describe("duplicatePlan", () => {
    it("creates a private copy with the same items in order and the same audience (ADR 060)", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: null,
        isPublic: true,
        name: "FBW",
        audience: "FEMALE",
        items: [
          { exerciseId: "e2", orderInPlan: 1, alternativeExerciseIds: ["e3"], supersetGroup: "g" },
          { exerciseId: "e1", orderInPlan: 0, alternativeExerciseIds: [], supersetGroup: "g" },
        ],
      });
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "copy" });

      await service.duplicatePlan("p1", "user-1");

      expect(mockRepo.create).toHaveBeenCalledWith({
        name: "FBW (kopia)",
        creatorUserId: "user-1",
        isPublic: false,
        audience: "FEMALE",
        exerciseIds: ["e1", "e2"],
        alternatives: { e1: [], e2: ["e3"] },
        supersetGroups: { e1: "g", e2: "g" },
      });
    });

    it("a day copied with the whole plan keeps its day name and order in the new group (ADR 065)", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: null,
        isPublic: true,
        name: "FBW Kobieta - Trening B",
        programId: "old-group",
        programName: "FBW Kobieta",
        dayName: "Trening B",
        dayOrder: 1,
        items: [{ exerciseId: "e1", orderInPlan: 0, alternativeExerciseIds: [], supersetGroup: null }],
      });
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "copy" });

      await service.duplicatePlan("p1", "user-1", "Mój FBW - Trening B", undefined, { programId: "new-group", programName: "Mój FBW" });

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Mój FBW - Trening B",
          programId: "new-group",
          programName: "Mój FBW",
          dayName: "Trening B",
          dayOrder: 1,
        }),
      );
    });

    it("a single copy without a group leaves the day fields out", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1", creatorUserId: null, isPublic: true, name: "FBW Kobieta - Trening B", programId: "g", dayName: "Trening B",
        items: [],
      });
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "copy" });
      await service.duplicatePlan("p1", "user-1", "Kopia");
      expect(mockRepo.create.mock.calls[0][0]).not.toHaveProperty("programId");
    });

    it("rejects when source plan is not visible", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "someone-else",
        isPublic: false,
        items: [],
      });

      await expect(service.duplicatePlan("p1", "user-1")).rejects.toThrow(
        "Nie znaleziono planu",
      );
    });
  });

  describe("getPlanById", () => {
    it("returns plan when caller is owner", async () => {
      const plan = {
        id: "p1",
        creatorUserId: "user-1",
        isPublic: false,
        items: [],
      };
      mockRepo.findById.mockResolvedValue(plan);

      expect(await service.getPlanById("p1", "user-1")).toEqual(plan);
    });

    it("returns plan when plan is built-in", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: null,
        isPublic: true,
        items: [],
      });

      const result = await service.getPlanById("p1", "user-1");
      expect(result.id).toBe("p1");
    });

    it("returns plan when it is public and from another user", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "other",
        isPublic: true,
        items: [],
      });

      const result = await service.getPlanById("p1", "user-1");
      expect(result.id).toBe("p1");
    });

    it("hides plan from non-owner when not public", async () => {
      mockRepo.findById.mockResolvedValue({
        id: "p1",
        creatorUserId: "other",
        isPublic: false,
        items: [],
      });

      await expect(service.getPlanById("p1", "user-1")).rejects.toThrow(
        "Nie znaleziono planu",
      );
    });
  });

  describe("favoritePlan", () => {
    it("adds favorite for own plan", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p1", creatorUserId: "user-1", isPublic: false, items: [] });
      await service.favoritePlan("p1", "user-1");
      expect(mockRepo.addFavorite).toHaveBeenCalledWith("user-1", "p1");
    });

    it("adds favorite for built-in plan (creatorUserId null)", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p2", creatorUserId: null, isPublic: false, items: [] });
      await service.favoritePlan("p2", "user-99");
      expect(mockRepo.addFavorite).toHaveBeenCalledWith("user-99", "p2");
    });

    it("adds favorite for visible public plan of another user", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p3", creatorUserId: "user-2", isPublic: true, items: [] });
      await service.favoritePlan("p3", "user-1");
      expect(mockRepo.addFavorite).toHaveBeenCalledWith("user-1", "p3");
    });

    it("throws NotFoundError when plan does not exist", async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.favoritePlan("no-plan", "user-1")).rejects.toThrow("Nie znaleziono planu");
    });

    it("throws NotFoundError for private plan of another user", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p4", creatorUserId: "user-2", isPublic: false, items: [] });
      await expect(service.favoritePlan("p4", "user-1")).rejects.toThrow("Nie znaleziono planu");
    });
  });

  describe("getPlanHistory", () => {
    const planRow = (creatorUserId: string | null, currentVersion = 1) => ({
      id: "p1",
      name: "Push",
      shortName: null,
      creatorUserId,
      isPublic: true,
      currentVersion,
      updatedAt: new Date("2026-01-01"),
      items: [{ exerciseId: "e1", orderInPlan: 0, exercise: { name: "Bench" } }],
    });
    const ver = (version: number, createdAt: string) => ({ version, createdAt: new Date(createdAt) });
    const workout = (id: string, workoutDate: string, workoutPlanVersion: number | null) => ({
      id, workoutDate: new Date(workoutDate), workoutName: id, workoutPlanVersion, setCount: 3,
    });

    it("lists versions newest first, marks the current one and groups workouts per version", async () => {
      mockRepo.findById.mockResolvedValue(planRow("user-1", 2));
      mockRepo.findVersions.mockResolvedValue([ver(2, "2026-02-01"), ver(1, "2026-01-01")]);
      mockRepo.findPlanWorkouts.mockResolvedValue([
        workout("w3", "2026-02-05", 2),
        workout("w2", "2026-01-20", null), // before v2 was created
        workout("w1", "2026-01-10", 1),
      ]);

      const history = await service.getPlanHistory("p1", "user-1");

      expect(history.map((v) => [v.version, v.isCurrent, v.workouts.map((w) => w.id)])).toEqual([
        [2, true, ["w3"]],
        [1, false, ["w2", "w1"]],
      ]);
      expect(history[0]!.workouts[0]).toEqual({ id: "w3", workoutDate: new Date("2026-02-05"), workoutName: "w3", setCount: 3 });
    });

    it("stands in the present state when the current version has no row yet", async () => {
      mockRepo.findById.mockResolvedValue(planRow("user-1"));
      mockRepo.findVersions.mockResolvedValue([]);

      expect(await service.getPlanHistory("p1", "user-1")).toEqual([
        {
          version: 1,
          name: "Push",
          shortName: null,
          isPublic: true,
          exercises: [{ exerciseId: "e1", name: "Bench" }],
          edits: [],
          createdAt: new Date("2026-01-01"),
          isCurrent: true,
          workouts: [],
        },
      ]);
    });

    it("lets admin see history of a built-in plan", async () => {
      mockRepo.findById.mockResolvedValue(planRow(null));
      mockRepo.findVersions.mockResolvedValue([ver(1, "2026-01-01")]);

      await expect(service.getPlanHistory("p1", "admin", true)).resolves.toHaveLength(1);
    });

    it("forbids non-admin on a built-in plan and non-owner on someone else's plan", async () => {
      mockRepo.findById.mockResolvedValue(planRow(null));
      await expect(service.getPlanHistory("p1", "user-1")).rejects.toThrow(/historię/);

      mockRepo.findById.mockResolvedValue(planRow("other"));
      await expect(service.getPlanHistory("p1", "user-1", true)).rejects.toThrow(/historię/);
    });
  });

  describe("startNewVersion", () => {
    const own = { id: "p1", creatorUserId: "user-1", items: [] };

    it("lets the owner start a version", async () => {
      mockRepo.findById.mockResolvedValue(own);
      mockRepo.startNewVersion.mockResolvedValue({ id: "p1", currentVersion: 2 });
      await expect(service.startNewVersion("p1", "user-1")).resolves.toMatchObject({ currentVersion: 2 });
      expect(mockRepo.startNewVersion).toHaveBeenCalledWith("p1", "user-1");
    });

    it("passes the sync stamp through", async () => {
      mockRepo.findById.mockResolvedValue(own);
      const stamp = { updatedAt: new Date("2026-01-01") };
      await service.startNewVersion("p1", "user-1", false, stamp);
      expect(mockRepo.startNewVersion).toHaveBeenCalledWith("p1", "user-1", stamp);
    });

    it("lets an admin version a built-in plan, forbids everyone else on it and on foreign plans", async () => {
      mockRepo.findById.mockResolvedValue({ ...own, creatorUserId: null });
      await expect(service.startNewVersion("p1", "admin", true)).resolves.not.toThrow();
      await expect(service.startNewVersion("p1", "user-1")).rejects.toThrow(/wersje/);
      mockRepo.findById.mockResolvedValue({ ...own, creatorUserId: "other" });
      await expect(service.startNewVersion("p1", "admin", true)).rejects.toThrow(/wersje/);
    });

    it("404s for a missing plan", async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.startNewVersion("p1", "user-1")).rejects.toThrow("Nie znaleziono planu");
    });
  });

  describe("unfavoritePlan", () => {
    it("removes favorite when plan exists", async () => {
      mockRepo.findById.mockResolvedValue({ id: "p1", creatorUserId: "user-1", isPublic: false, items: [] });
      await service.unfavoritePlan("p1", "user-1");
      expect(mockRepo.removeFavorite).toHaveBeenCalledWith("user-1", "p1");
    });

    it("throws NotFoundError when plan does not exist", async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.unfavoritePlan("no-plan", "user-1")).rejects.toThrow("Nie znaleziono planu");
    });
  });

  describe("alternatives (#295)", () => {
    it("create checks that the alternatives exist and passes them on", async () => {
      mockRepo.findExercisesByIds.mockImplementation(async (ids: string[]) => ids.map((id) => exerciseStub(id)));
      mockRepo.findByCreatorAndName.mockResolvedValue(null);
      mockRepo.create.mockResolvedValue({ id: "p1" });

      await service.createPlan({ name: "Plan", exerciseIds: ["e1"], alternatives: { e1: ["e2", "e3"] }, isPublic: false }, "user-1");

      expect(mockRepo.findExercisesByIds).toHaveBeenCalledWith(["e2", "e3"]);
      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ alternatives: { e1: ["e2", "e3"] } }));
    });

    it("create rejects a missing alternative exercise", async () => {
      mockRepo.findExercisesByIds.mockImplementation(async (ids: string[]) => ids.filter((id) => id !== "gone").map((id) => exerciseStub(id)));
      mockRepo.findByCreatorAndName.mockResolvedValue(null);

      await expect(
        service.createPlan({ name: "Plan", exerciseIds: ["e1"], alternatives: { e1: ["gone"] }, isPublic: false }, "user-1"),
      ).rejects.toThrow();
      expect(mockRepo.create).not.toHaveBeenCalled();
    });

    it("rejects an exercise as its own alternative and a key outside the plan", async () => {
      await expect(
        service.createPlan({ name: "Plan", exerciseIds: ["e1"], alternatives: { e1: ["e1"] }, isPublic: false }, "user-1"),
      ).rejects.toThrow("Ćwiczenie nie może być swoją alternatywą");
      mockRepo.findById.mockResolvedValue({ id: "p1", creatorUserId: "user-1", isPublic: false, name: "Plan", items: [{ exerciseId: "e1", orderInPlan: 0, alternativeExerciseIds: [] }] });
      await expect(service.updatePlan("p1", { alternatives: { e9: ["e2"] } }, "user-1")).rejects.toThrow("Alternatywa dotyczy ćwiczenia spoza planu");
      expect(mockRepo.update).not.toHaveBeenCalled();
    });
  });
});
