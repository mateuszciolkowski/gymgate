import { describe, expect, it } from "vitest";
import { videoEntryErrors } from "./exercise-videos.js";

const id = "0558696e-a14d-4672-b5b2-2c132ad8eaa1";

describe("videoEntryErrors", () => {
  it("accepts a proper video path that contains the exercise id", () => {
    expect(videoEntryErrors({ exerciseId: id, videoUrl: `exercise-videos/bayesian-curl_${id}.mp4` })).toEqual([]);
    expect(videoEntryErrors({ exerciseId: id, videoUrl: `exercise-videos/bayesian-curl_${id}-v2.mp4` })).toEqual([]);
  });
  it("rejects a wrong extension or folder", () => {
    expect(videoEntryErrors({ exerciseId: id, videoUrl: `exercise-videos/bayesian-curl_${id}.mov` })[0]).toContain("bad name");
    expect(videoEntryErrors({ exerciseId: id, videoUrl: `exercise-photos/bayesian-curl_${id}.mp4` })[0]).toContain("bad name");
  });
  it("rejects a file of another exercise", () => {
    expect(videoEntryErrors({ exerciseId: id, videoUrl: "exercise-videos/x_11111111-1111-1111-1111-111111111111.mp4" }).join()).toContain("does not contain exerciseId");
  });
});
