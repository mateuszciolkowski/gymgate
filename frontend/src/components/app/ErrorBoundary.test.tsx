// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import "fake-indexeddb/auto";
import { cleanup, render, screen } from "@testing-library/react";
import { ErrorBoundary } from "./ErrorBoundary";
import { localStore } from "@/utils/localStore";

const Boom = (): never => {
  throw new Error("render exploded");
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ErrorBoundary", () => {
  it("renders children when nothing throws", () => {
    render(
      <ErrorBoundary>
        <p>ok</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("ok")).toBeTruthy();
  });

  it("shows a Polish message with a reload button instead of a white screen, and keeps local data", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await localStore.addPendingSync({
      type: "create",
      entity: "set",
      endpoint: "/api/workouts/items/i1/sets",
      method: "POST",
      timestamp: 1,
      retries: 0,
    });

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByRole("alert").textContent).toContain("Coś poszło nie tak");
    expect(screen.getByRole("button", { name: "Odśwież aplikację" })).toBeTruthy();
    expect((await localStore.getPendingSyncOperations()).length).toBe(1);
  });
});
