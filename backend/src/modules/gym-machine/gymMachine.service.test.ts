import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotFoundError } from "../../common/errors.js";
import * as repo from "./gymMachine.repository.js";
import * as gyms from "../gym/gym.service.js";
import { createMachine, ownMachineId } from "./gymMachine.service.js";

vi.mock("./gymMachine.repository.js");
vi.mock("../gym/gym.service.js");

const machine = (userId: string) => ({ id: "m1", userId, gymId: "g1", name: "Brama", ordinary: false, station: null, exerciseIds: [], thumb: null, createdAt: new Date(), updatedAt: new Date() });
const dto = { id: "m1", gymId: "g1", name: "Brama" };

describe("gym machine service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("a retried create returns the existing machine", async () => {
    vi.mocked(repo.findById).mockResolvedValue(machine("u1"));
    expect(await createMachine(dto, "u1")).toMatchObject({ id: "m1" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("an id owned by someone else is forbidden", async () => {
    vi.mocked(repo.findById).mockResolvedValue(machine("u2"));
    await expect(createMachine(dto, "u1")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("an invisible gym is not found", async () => {
    vi.mocked(repo.findById).mockResolvedValue(null);
    vi.mocked(gyms.findVisibleGym).mockResolvedValue(null);
    await expect(createMachine(dto, "u1")).rejects.toThrow(new NotFoundError("Nie znaleziono siłowni"));
  });

  it("ownMachineId: own id, null for foreign or missing, undefined when not sent", async () => {
    vi.mocked(repo.findById).mockResolvedValueOnce(machine("u1")).mockResolvedValueOnce(machine("u2")).mockResolvedValueOnce(null);
    expect(await ownMachineId("u1", "m1")).toBe("m1");
    expect(await ownMachineId("u1", "m1")).toBeNull();
    expect(await ownMachineId("u1", "m1")).toBeNull();
    expect(await ownMachineId("u1", undefined)).toBeUndefined();
  });
});
