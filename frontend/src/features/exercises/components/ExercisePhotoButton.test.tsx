// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ExercisePhotoButton } from "./ExercisePhotoButton";

afterEach(cleanup);

it("shows the photo icon instead of a broken picture when the photo cannot be loaded", () => {
  render(<ExercisePhotoButton exerciseName="Przysiad" thumbnail photos={[{ id: "p", photoStage: "START", photoUrl: "squat.jpg" }]} />);
  const button = screen.getByRole("button", { name: "Pokaż zdjęcie" });
  fireEvent.error(button.querySelector("img")!);
  expect(button.querySelector("img")).toBeNull();
  expect(button.querySelector("svg")).not.toBeNull();
});
