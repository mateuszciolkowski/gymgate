import { fireEvent, screen } from "@testing-library/react-native";
import { DEFAULT_PROGRESSION } from "@/domain/progression";
import { renderThemed } from "@/ui/testUtils";
import { loadProgressionSettings, saveExerciseRange, saveProgressionSettings, setProgressionStore } from "./progressionStore";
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
    const saved = { enabled: true, repMin: 5, repMax: 8, countedSets: "all" as const, extraSets: false, ranges: { a: { repMin: 3, repMax: 5 } } };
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

  it("modal saves the counted sets and the extra-set switch, keeping the stored range (#294, #137)", async () => {
    const onSave = jest.fn();
    await renderThemed(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.queryByTestId("progression-min")).toBeNull();
    await fireEvent.press(screen.getByTestId("progression-counted-all"));
    await fireEvent.press(screen.getByTestId("progression-extra-sets"));
    await fireEvent.press(screen.getByTestId("progression-save"));
    expect(onSave).toHaveBeenCalledWith({ repMin: 8, repMax: 12, countedSets: "all", extraSets: false });
  });
});

describe("RepRangeModal (#137)", () => {
  const fallback = { repMin: 6, repMax: 8, compound: true };

  it("saves an own range", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={fallback} fallback={fallback} onSave={onSave} onClose={jest.fn()} />);
    expect(screen.getByText(/Domyślnie ćwiczenie wielostawowe: 6–8 powt\./)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("rep-range-min"), "4");
    await fireEvent.changeText(screen.getByTestId("rep-range-max"), "6");
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(onSave).toHaveBeenCalledWith({ repMin: 4, repMax: 6 });
  });

  it("the default range, typed or by the button, clears the own one", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={{ repMin: 4, repMax: 6 }} fallback={fallback} onSave={onSave} onClose={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("rep-range-default"));
    expect(onSave).toHaveBeenLastCalledWith(null);
    await fireEvent.changeText(screen.getByTestId("rep-range-min"), "6");
    await fireEvent.changeText(screen.getByTestId("rep-range-max"), "8");
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(onSave).toHaveBeenLastCalledWith(null);
  });

  it("shows the error under the field and does not save a reversed range", async () => {
    const onSave = jest.fn();
    await renderThemed(<RepRangeModal initial={fallback} fallback={fallback} onSave={onSave} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("rep-range-min"), "12");
    await fireEvent.press(screen.getByTestId("rep-range-save"));
    expect(screen.getByText(/dolna granica nie większa niż górna/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});
