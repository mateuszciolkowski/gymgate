// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TypedGymsRow } from "./TypedGymsRow";

const data = vi.hoisted(() => ({ workouts: [] as object[], updateWorkout: vi.fn() }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/features/gyms/GymPicker", () => ({ GymPicker: ({ onPick }: { onPick: (g: object) => void }) => <button onClick={() => onPick({ gymId: "g1", gymName: "Just GYM" })}>Just GYM z listy</button> }));
vi.mock("@/utils/gyms", () => ({ sendQueuedGym: async () => undefined }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/utils/toast", () => ({ showToast: toast }));

const open = () => {
  render(<TypedGymsRow />);
  fireEvent.click(screen.getByText("Połącz siłownie"));
};

beforeEach(() => {
  vi.resetAllMocks();
  data.workouts = [
    { id: "w1", gymId: null, gymName: "Just Gym Rewolucji" },
    { id: "w2", gymId: null, gymName: "just gym rewolucji" },
    { id: "w3", gymId: "g1", gymName: "Just GYM" },
    { id: "w4", gymId: null, gymName: "Nad rzeką" },
  ];
});
afterEach(cleanup);

it("links every workout of a typed name to the picked gym, and no other", async () => {
  open();
  fireEvent.click(screen.getByText("Just Gym Rewolucji"));
  fireEvent.click(screen.getByText("Just GYM z listy"));
  await waitFor(() => expect(toast).toHaveBeenCalledWith("Połączono: 2 treningi"));
  expect(data.updateWorkout.mock.calls).toEqual(["w1", "w2"].map((id) => [id, { gymId: "g1", gymName: "Just GYM" }]));
});

it("a refused change says so and stops", async () => {
  data.updateWorkout.mockRejectedValueOnce(new Error("Nie udało się zapisać treningu"));
  open();
  fireEvent.click(screen.getByText("Just Gym Rewolucji"));
  fireEvent.click(screen.getByText("Just GYM z listy"));
  await waitFor(() => expect(toast).toHaveBeenCalledWith("Nie udało się zapisać treningu"));
  expect(data.updateWorkout).toHaveBeenCalledTimes(1);
});

it("is hidden when every workout is linked", () => {
  data.workouts = [{ id: "w3", gymId: "g1", gymName: "Just GYM" }];
  render(<TypedGymsRow />);
  expect(screen.queryByText("Połącz siłownie")).toBeNull();
});
