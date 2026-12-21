import { fireEvent, screen } from "@testing-library/react-native";
import { DEFAULT_PROGRESSION } from "@/domain/progression";
import { renderThemed } from "@/ui/testUtils";
import { loadProgressionSettings, saveExerciseRange, saveExerciseSets, saveProgressionSettings, setProgressionStore } from "./progressionStore";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { RepRangeModal } from "./RepRangeModal";

const memoryStore = () => {
  const data = new Map<string, string>();
  setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
};

describe("progression settings (#125)", () => {
  afterEach(() => setProgressionStore(null));

  it("defaults without a store, and round-trips through the device store", () => {
    expect(loadProgressionSettings()).toEqual(DEFAULT_PROGRESSION);
    memoryStore();
    const saved = { enabled: true, repMin: 5, repMax: 8, countedSets: "all" as const, extraSets: false, ranges: { a: { repMin: 3, repMax: 5 } }, defaultSets: 4, sets: { a: 2 }, commonRange: { repMin: 6, repMax: 8 }, useBodyWeight: false };
    saveProgressionSettings(saved);
    expect(loadProgressionSettings()).toEqual(saved);
  });

  it("sets and clears one exercise's own range (#137)", () => {
    memoryStore();
    saveExerciseRange("a", { repMin: 4, repMax: 6 });
    expect(loadProgressionSettings().ranges).toEqual({ a: { repMin: 4, repMax: 6 } });
    saveExerciseRange("a", null);
    expect(loadProgressionSettings().ranges).toEqual({});
  });

  it("sets and clears one exercise's own number of sets; the default count is no own entry (#304)", () => {
    memoryStore();
    saveExerciseSets("a", 4);
    expect(loadProgressionSettings().sets).toEqual({ a: 4 });
    saveExerciseSets("a", 3);
    expect(loadProgressionSettings().sets).toEqual({});
    saveExerciseSets("a", 5);
    saveExerciseSets("a", null);
    expect(loadProgressionSettings().sets).toEqual({});
  });

  it("modal saves the counted sets and the extra-set switch, keeping the stored range (#294, #137)", async () => {
    const onSave = jest.fn();
    await renderThemed(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.queryByTestId("progression-min")).toBeNull();
    await fireEvent.press(screen.getByTestId("progression-counted-all"));
    await fireEvent.press(screen.getByTestId("progression-extra-sets"));
    await fireEvent.press(screen.getByTestId("progression-save"));
    expect(onSave).toHaveBeenCalledWith({ repMin: 8, repMax: 12, countedSets: "all", extraSets: false, defaultSets: 3, commonRange: null });
  });

  it("modal: 'Wg ćwiczenia' by default; a picked common range is described and saved (#432)", async () => {
    const onSave = jest.fn();
    await renderThemed(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.getByTestId("progression-range-exercise").props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId("progression-range-8–12"));
    expect(screen.getByTestId("progression-desc-commonRange")).toHaveTextContent(/Każde ćwiczenie w zakresie 8–12 powtórzeń\./);
    await fireEvent.press(screen.getByTestId("progression-save"));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ commonRange: { repMin: 8, repMax: 12 } }));
  });

  it("modal describes each setting and updates the text when the value changes (#331)", async () => {
    await renderThemed(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={jest.fn()} onClose={jest.fn()} />);
    expect(screen.getByTestId("progression-desc-countedSets")).toHaveTextContent(/rozgrzewka nie blokuje podwyżki/);
    expect(screen.getByText(/^Np\. rozgrzewka 40 kg × 5/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("progression-counted-all"));
    expect(screen.getByTestId("progression-desc-countedSets")).toHaveTextContent(/Liczą się wszystkie serie/);
    expect(screen.getByTestId("progression-desc-defaultSets")).toHaveTextContent(/najwyżej 4/);
    await fireEvent.press(screen.getByTestId("progression-sets-5"));
    expect(screen.getByTestId("progression-desc-defaultSets")).toHaveTextContent(/najwyżej 6/);
    expect(screen.getByText(/podpowie 1 serię więcej/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("progression-extra-sets"));
    expect(screen.getByText(/zamiast serii/)).toBeOnTheScreen();
  });

  it("modal saves the default number of sets; a stored count outside the chips shows selected (#304)", async () => {
    const onSave = jest.fn();
    await renderThemed(<ProgressionSettingsModal initial={{ ...DEFAULT_PROGRESSION, defaultSets: 7 }} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.getByText("Domyślna liczba serii")).toBeOnTheScreen();
    expect(screen.getByTestId("progression-desc-defaultSets")).toHaveTextContent(/Możesz to zmienić przy każdym ćwiczeniu\./);
    expect(screen.getByTestId("progression-sets-7").props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByTestId("progression-sets-4"));
    await fireEvent.press(screen.getByTestId("progression-save"));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ defaultSets: 4 }));
  });
});

describe("RepRangeModal (#137)", () => {
  const fallback = { repMin: 6, repMax: 8, compound: true };

  it("saves an own range", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} defaultSets={3} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.getByText(/Domyślnie: 3 × 6–8 powt\./)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("rep-range-min"), "4");
    await fireEvent.changeText(screen.getByTestId("rep-range-max"), "6");
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(onSave).toHaveBeenCalledWith({ repMin: 4, repMax: 6 }, null);
  });

  it("saves own sets; the default count saves none (#304)", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} defaultSets={3} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.getByTestId("rep-range-sets")).toBeOnTheScreen();
    expect(screen.getByTestId("rep-range-save")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("rep-range-sets-4"));
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(onSave).toHaveBeenLastCalledWith(null, 4);
    // Back to the start: nothing to save again (#330); the default count saves none.
    await fireEvent.press(screen.getByTestId("rep-range-sets-3"));
    expect(screen.getByTestId("rep-range-save")).toBeDisabled();
  });

  it("the default range, typed or by the button, clears the own one", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={{ repMin: 4, repMax: 6 }} fallback={fallback} initialSets={5} defaultSets={3} onSave={onSave} onClose={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("rep-range-default"));
    expect(onSave).toHaveBeenLastCalledWith(null, null);
    await fireEvent.changeText(screen.getByTestId("rep-range-min"), "6");
    await fireEvent.changeText(screen.getByTestId("rep-range-max"), "8");
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(onSave).toHaveBeenLastCalledWith(null, 5);
  });

  it("shows the error under the field and does not save a reversed range", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={fallback} fallback={fallback} initialSets={3} defaultSets={3} onSave={onSave} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("rep-range-min"), "12");
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(screen.getByText(/dolna granica nie większa niż górna/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});
