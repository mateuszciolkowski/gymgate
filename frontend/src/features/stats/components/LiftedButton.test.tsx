// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LiftedButton } from "./LiftedButton";

const workout = (workoutDate: string, reps: number) => ({ status: "COMPLETED", workoutDate, items: [{ exercise: { name: "Przysiad" }, sets: [{ weight: "100", repetitions: reps }] }] });

describe("LiftedButton (#598)", () => {
  it("opens the comparison for everything and switches to this month", () => {
    render(<LiftedButton unit="kg" workouts={[workout(new Date().toISOString(), 3), workout("2020-01-10T12:00:00Z", 60)]} />);
    expect(screen.queryByTestId("lifted-picture")).toBeNull();
    fireEvent.click(screen.getByTestId("open-lifted"));
    expect(screen.getByText("To więcej, niż waży słoń")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ten miesiąc" }));
    expect(screen.getByText("To więcej, niż waży motocykl")).toBeTruthy();
  });

  it("is not there without any load", () => {
    render(<LiftedButton unit="kg" workouts={[]} />);
    expect(screen.queryByTestId("open-lifted")).toBeNull();
  });
});
