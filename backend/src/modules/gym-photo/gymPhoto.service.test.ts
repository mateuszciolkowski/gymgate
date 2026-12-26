import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../common/errors.js";
import * as gyms from "../gym/gym.service.js";
import * as repo from "./gymPhoto.repository.js";
import { MAX_PHOTOS, savePhoto } from "./gymPhoto.service.js";

vi.mock("./gymPhoto.repository.js");
vi.mock("../gym/gym.service.js");

const key = { exerciseId: "e1", gymId: "g1" };
const photo = { image: "/9j/A", updatedAt: new Date() };

describe("gym photo service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(repo.canSeeExercise).mockResolvedValue(true);
    vi.mocked(gyms.findVisibleGym).mockResolvedValue({ id: "g1" } as never);
    vi.mocked(repo.find).mockResolvedValue(null);
    vi.mocked(repo.countOf).mockResolvedValue(MAX_PHOTOS);
  });

  it("stops at the limit, but still replaces a photo", async () => {
    await expect(savePhoto("u1", key, "/9j/B")).rejects.toThrow("najwyżej");
    vi.mocked(repo.find).mockResolvedValue(photo);
    vi.mocked(repo.save).mockResolvedValue(photo);
    expect(await savePhoto("u1", key, "/9j/B")).toBe(photo);
  });

  it("an exercise or gym the user cannot see is not found", async () => {
    vi.mocked(repo.canSeeExercise).mockResolvedValueOnce(false);
    await expect(savePhoto("u1", key, "/9j/B")).rejects.toBeInstanceOf(NotFoundError);
    vi.mocked(gyms.findVisibleGym).mockResolvedValue(null);
    await expect(savePhoto("u1", key, "/9j/B")).rejects.toBeInstanceOf(NotFoundError);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
