// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { RepRangeModal } from "./RepRangeModal";
import { DEFAULT_PROGRESSION } from "@/utils/progression";

describe("ProgressionSettingsModal (#125)", () => {
  it("saves the counted sets and the extra-set switch, keeping the stored range (#294, #137)", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={() => {}} />);
    expect(screen.queryByLabelText("Od (powt.)")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wszystkie serie" }));
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith({ repMin: 8, repMax: 12, countedSets: "all", extraSets: false });
  });
});

describe("RepRangeModal (#137)", () => {
  const fallback = { repMin: 6, repMax: 8, compound: true };

  it("saves an own range", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByText(/Domyślnie ćwiczenie wielostawowe: 6–8 powt\./)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith({ repMin: 4, repMax: 6 });
  });

  it("the default range, typed or by the button, clears the own one", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={{ repMin: 4, repMax: 6 }} fallback={fallback} onSave={onSave} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Domyślny" }));
    expect(onSave).toHaveBeenLastCalledWith(null);
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenLastCalledWith(null);
  });

  it("refuses a range whose bottom is above the top", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByRole("alert").textContent).toMatch(/dolna granica nie większa niż górna/);
    expect(onSave).not.toHaveBeenCalled();
  });
});
