import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { addSet, deleteItem } from "@/db/repositories";
import { setupWorld } from "@/db/testing";
import { DELETED_ELSEWHERE, guardWrite, WRITE_FAILED } from "./alerts";
import { ErrorScreen } from "./ErrorScreen";
import { subscribeToast } from "./toast";

describe("guardWrite", () => {
  let alert: jest.SpyInstance;
  beforeEach(() => (alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined)));
  afterEach(() => alert.mockRestore());

  it("returns the result of a write that works", () => {
    expect(guardWrite(() => 5)).toBe(5);
    expect(alert).not.toHaveBeenCalled();
  });

  it("a record deleted on another device (pull landed while a dialog was open) is a toast, not a throw or a dialog (#208)", () => {
    const { ctx } = setupWorld();
    const toast = jest.fn();
    const unsubscribe = subscribeToast(toast);
    expect(guardWrite(() => addSet(ctx, "gone-item", { weight: 50, repetitions: 5 }))).toBeUndefined();
    expect(guardWrite(() => deleteItem(ctx, "gone-item"))).toBeUndefined();
    unsubscribe();
    expect(toast.mock.calls.map((c) => c[0]?.message)).toEqual([DELETED_ELSEWHERE, DELETED_ELSEWHERE]);
    expect(alert).not.toHaveBeenCalled();
  });

  it("any other failure is reported as a toast instead of crashing the press handler (#208)", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const toast = jest.fn();
    const unsubscribe = subscribeToast(toast);
    expect(guardWrite(() => { throw new Error("disk full"); })).toBeUndefined();
    unsubscribe();
    expect(toast).toHaveBeenCalledWith({ message: WRITE_FAILED, action: undefined });
    expect(alert).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("ErrorScreen (expo-router ErrorBoundary)", () => {
  it("shows a Polish message without any provider and retries on the button", async () => {
    const retry = jest.fn();
    await render(<ErrorScreen error={new Error("boom")} retry={retry} />);
    expect(screen.getByText("Coś poszło nie tak")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("error-retry"));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("is exported as ErrorBoundary by the root and the signed-in layout", () => {
    const fs = jest.requireActual<typeof import("fs")>("fs");
    for (const file of ["app/_layout.tsx", "app/(app)/_layout.tsx"]) {
      expect(fs.readFileSync(file, "utf8")).toMatch(/export \{ ErrorScreen as ErrorBoundary \}/);
    }
  });
});
