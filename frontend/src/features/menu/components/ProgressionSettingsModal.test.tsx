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
    expect(onSave).toHaveBeenCalledWith({ repMin: 8, repMax: 12, countedSets: "all", extraSets: false, defaultSets: 3, commonRange: null });
  });

  it("saves the default number of sets; a stored count outside the chips shows as its own chip (#304)", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={{ ...DEFAULT_PROGRESSION, defaultSets: 7 }} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByTestId("desc-defaultSets").textContent).toContain("Możesz to zmienić przy każdym ćwiczeniu.");
    expect(screen.getByTestId("default-sets-7").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("default-sets-4"));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ defaultSets: 4 }));
  });
});

describe("ProgressionSettingsModal common range (#432)", () => {
  it("'Wg ćwiczenia' by default; a picked range is saved and described", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Wg ćwiczenia" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "8–12" }));
    expect(screen.getByTestId("desc-commonRange").textContent).toContain("Każde ćwiczenie w zakresie 8–12 powtórzeń.");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ commonRange: { repMin: 8, repMax: 12 } }));
  });

  it("goes back to 'Wg ćwiczenia'", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={{ ...DEFAULT_PROGRESSION, commonRange: { repMin: 6, repMax: 8 } }} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "6–8" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Wg ćwiczenia" }));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ commonRange: null }));
  });
});

describe("ProgressionSettingsModal descriptions (#331)", () => {
  it("describes each setting and updates the text when the value changes", () => {
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={vi.fn()} onClose={() => {}} />);
    expect(screen.getByTestId("desc-countedSets").textContent).toContain("rozgrzewka nie blokuje podwyżki");
    expect(screen.getByText(/^Np\. rozgrzewka 40 kg × 5/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wszystkie serie" }));
    expect(screen.getByTestId("desc-countedSets").textContent).toContain("Liczą się wszystkie serie");
    expect(screen.getByTestId("desc-defaultSets").textContent).toContain("najwyżej 4");
    fireEvent.click(screen.getByTestId("default-sets-5"));
    expect(screen.getByTestId("desc-defaultSets").textContent).toContain("najwyżej 6");
    expect(screen.getByText(/podpowie 1 serię więcej/)).toBeTruthy();
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByText(/zamiast serii/)).toBeTruthy();
  });
});

describe("RepRangeModal (#137)", () => {
  const fallback = { repMin: 6, repMax: 8, compound: true };

  it("saves an own range", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} fallbackSets={3} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByText(/Domyślnie: 3 serie × 6–8 powt\./)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith({ repMin: 4, repMax: 6 }, null);
  });

  it("the default range, typed or by the button, clears the own one", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={{ repMin: 4, repMax: 6 }} fallback={fallback} initialSets={4} fallbackSets={3} onSave={onSave} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Domyślny" }));
    expect(onSave).toHaveBeenLastCalledWith(null, null);
    fireEvent.click(screen.getByLabelText("Mniej serii"));
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenLastCalledWith(null, null);
  });

  it("saves an own number of sets (#304)", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} fallbackSets={3} onSave={onSave} onClose={() => {}} />);
    fireEvent.click(screen.getByLabelText("Więcej serii"));
    expect(screen.getByTestId("rep-range-sets").textContent).toContain("4 serie");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(null, 4);
  });

  it("refuses a range whose bottom is above the top", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} fallbackSets={3} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByRole("alert").textContent).toMatch(/dolna granica nie większa niż górna/);
    expect(onSave).not.toHaveBeenCalled();
  });
});
