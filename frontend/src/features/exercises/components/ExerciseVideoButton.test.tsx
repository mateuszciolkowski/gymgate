// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ExerciseVideoButton } from "./ExerciseVideoButton";

describe("ExerciseVideoButton", () => {
  it("renders nothing without a video", () => {
    const { container } = render(<ExerciseVideoButton videoUrl={null} exerciseName="Przysiad" />);
    expect(container.innerHTML).toBe("");
  });

  it("opens a looping, muted, inline video of the exercise", () => {
    render(<ExerciseVideoButton videoUrl="exercise-videos/squat_x.mp4" exerciseName="Przysiad" />);
    fireEvent.click(screen.getByRole("button", { name: "Zobacz filmik" }));
    const video = document.querySelector("video")!;
    expect(video).not.toBeNull();
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.autoplay).toBe(true);
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.getAttribute("src")).toMatch(/\/uploads\/exercise-videos\/squat_x\.mp4$/);
    expect(screen.getByText("Przysiad")).toBeTruthy();
  });
});
