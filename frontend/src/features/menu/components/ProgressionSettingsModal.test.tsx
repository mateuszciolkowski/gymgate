// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { DEFAULT_PROGRESSION } from "@/utils/progression";

describe("ProgressionSettingsModal (#125)", () => {
  it("saves the range, the counted sets and the extra-set switch (#294)", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Wszystkie serie" }));
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith({ repMin: 5, repMax: 8, countedSets: "all", extraSets: false });
  });

  it("refuses a range whose bottom is above the top", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByRole("alert").textContent).toMatch(/dolna granica nie większa niż górna/);
    expect(onSave).not.toHaveBeenCalled();
  });
});
