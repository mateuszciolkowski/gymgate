// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TrainingsSwitch } from "./TrainingsSwitch";

afterEach(cleanup);

describe("TrainingsSwitch (ADR 057)", () => {
  it("marks the current view and switches to the other one", () => {
    const onChange = vi.fn();
    render(<TrainingsSwitch value="trainings" onChange={onChange} />);
    expect(screen.getByRole("tab", { name: "Historia" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Historia" }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("tab", { name: "Statystyki" }));
    expect(onChange).toHaveBeenCalledWith("stats");
  });
});
