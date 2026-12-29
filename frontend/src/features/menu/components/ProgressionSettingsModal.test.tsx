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
    fireEvent.click(screen.getByRole("switch", { name: /Dodatkowa seria/ }));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith({ repMin: 8, repMax: 12, countedSets: "all", pace: "sure", addWeight: true, addReps: true, extraSets: false, lighter: true, defaultSets: 3, commonRange: null });
  });

  it("how sure and which kinds (ADR 114)", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Tylko pewne" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Częściej" }));
    expect(screen.getByTestId("desc-pace").textContent).toContain("po jednym dobrym treningu");
    fireEvent.click(screen.getByRole("switch", { name: /Powrót i lżejszy start/ }));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ pace: "often", lighter: false, addWeight: true, addReps: true }));
  });

  it("saves the default number of sets; a stored count outside the chips shows as its own chip (#304)", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={{ ...DEFAULT_PROGRESSION, defaultSets: 7 }} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByTestId("desc-defaultSets").textContent).toContain("Zmienisz to też przy ćwiczeniu");
    expect(screen.getByTestId("default-sets-7").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("default-sets-4"));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ defaultSets: 4 }));
  });
});

describe("ProgressionSettingsModal common range (#432)", () => {
  it("'Auto' by default; a picked range is saved and described", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Auto" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "8-12" }));
    expect(screen.getByTestId("desc-commonRange").textContent).toContain("Jeden dla wszystkich ćwiczeń");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ commonRange: { repMin: 8, repMax: 12 } }));
  });

  it("goes back to 'Auto'", () => {
    const onSave = vi.fn();
    render(<ProgressionSettingsModal initial={{ ...DEFAULT_PROGRESSION, commonRange: { repMin: 6, repMax: 8 } }} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "6-8" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Auto" }));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ commonRange: null }));
  });
});

describe("ProgressionSettingsModal descriptions (#331, #467)", () => {
  it("one short line per setting, following its value; no examples", () => {
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={vi.fn()} onClose={() => {}} />);
    expect(screen.getByTestId("desc-countedSets").textContent).toBe("Rozgrzewka się nie liczy");
    fireEvent.click(screen.getByRole("button", { name: "Wszystkie serie" }));
    expect(screen.getByTestId("desc-countedSets").textContent).toBe("Rozgrzewka też się liczy");
    expect(screen.queryByText(/Np\. /)).toBeNull();
  });

  it("a window taller than the screen scrolls under its title (#466)", () => {
    render(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={vi.fn()} onClose={() => {}} />);
    expect(screen.getByRole("dialog").className).toContain("max-h-full");
    const body = screen.getByTestId("modal-body");
    expect(body.className).toContain("overflow-y-auto");
    expect(body.contains(screen.getByRole("button", { name: "Zapisz" }))).toBe(true);
    expect(body.contains(screen.getByRole("button", { name: "Zamknij" }))).toBe(false);
  });
});

describe("RepRangeModal (#137)", () => {
  const fallback = { repMin: 6, repMax: 8, compound: true };

  it("saves an own range", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} fallbackSets={3} suggests onSetTimed={() => {}} onSave={onSave} onClose={() => {}} />);
    expect(screen.getByText(/Domyślnie: 3 serie × 6-8 powt\./)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith({ repMin: 4, repMax: 6 }, null, true);
  });

  it("the default range, typed or by the button, clears the own one", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={{ repMin: 4, repMax: 6 }} fallback={fallback} initialSets={4} fallbackSets={3} suggests onSetTimed={() => {}} onSave={onSave} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Domyślny" }));
    expect(onSave).toHaveBeenLastCalledWith(null, null, true);
    fireEvent.click(screen.getByLabelText("Mniej serii"));
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenLastCalledWith(null, null, true);
  });

  it("saves an own number of sets (#304)", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} fallbackSets={3} suggests onSetTimed={() => {}} onSave={onSave} onClose={() => {}} />);
    fireEvent.click(screen.getByLabelText("Więcej serii"));
    expect(screen.getByTestId("rep-range-sets").textContent).toContain("4 serie");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(null, 4, true);
  });

  it("refuses a range whose bottom is above the top", () => {
    const onSave = vi.fn();
    render(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} fallbackSets={3} suggests onSetTimed={() => {}} onSave={onSave} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByRole("alert").textContent).toMatch(/dolna granica nie większa niż górna/);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("switches suggestions off for one exercise; not asked when they are off everywhere (ADR 114)", () => {
    const onSave = vi.fn();
    const props = { initial: fallback, fallback, initialSets: 3, fallbackSets: 3, onSetTimed: () => {}, onSave, onClose: () => {} };
    const { rerender } = render(<RepRangeModal {...props} suggests />);
    fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi przy tym ćwiczeniu" }));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSave).toHaveBeenCalledWith(null, null, false);
    rerender(<RepRangeModal {...props} suggests={null} />);
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("switches the exercise to time: no range and no suggestions, the stored range stays (#591)", () => {
    const [onSave, onSetTimed] = [vi.fn(), vi.fn()];
    render(<RepRangeModal initial={{ repMin: 4, repMax: 6 }} fallback={fallback} initialSets={3} fallbackSets={3} suggests onSetTimed={onSetTimed} onSave={onSave} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Czas" }));
    expect(screen.getByText("Domyślnie: 3 serie")).toBeTruthy();
    expect(screen.queryByLabelText("Od (powt.)")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(onSetTimed).toHaveBeenCalledWith(true);
    expect(onSave).toHaveBeenCalledWith({ repMin: 4, repMax: 6 }, null, true);
  });
});
