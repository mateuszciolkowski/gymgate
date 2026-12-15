import { fireEvent, screen } from "@testing-library/react-native";
import { DEFAULT_PROGRESSION } from "@/domain/progression";
import { renderThemed } from "@/ui/testUtils";
import { loadProgressionSettings, saveProgressionSettings, setProgressionStore } from "./progressionStore";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";

describe("progression settings (#125)", () => {
  afterEach(() => setProgressionStore(null));

  it("defaults without a store, and round-trips through the device store", () => {
    expect(loadProgressionSettings()).toEqual(DEFAULT_PROGRESSION);
    const data = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    saveProgressionSettings({ enabled: true, repMin: 5, repMax: 8, countedSets: "all" });
    expect(loadProgressionSettings()).toEqual({ enabled: true, repMin: 5, repMax: 8, countedSets: "all" });
  });

  it("modal saves the range and the counted sets", async () => {
    const onSave = jest.fn();
    await renderThemed(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("progression-min"), "5");
    await fireEvent.changeText(screen.getByTestId("progression-max"), "8");
    await fireEvent.press(screen.getByTestId("progression-counted-all"));
    await fireEvent.press(screen.getByTestId("progression-save"));
    expect(onSave).toHaveBeenCalledWith({ repMin: 5, repMax: 8, countedSets: "all" });
  });

  it("modal refuses a range whose bottom is above the top", async () => {
    const onSave = jest.fn();
    await renderThemed(<ProgressionSettingsModal initial={DEFAULT_PROGRESSION} onSave={onSave} onClose={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("progression-min"), "12");
    await fireEvent.changeText(screen.getByTestId("progression-max"), "6");
    await fireEvent.press(screen.getByTestId("progression-save"));
    expect(screen.getByTestId("progression-error")).toHaveTextContent(/dolna granica nie większa niż górna/);
    expect(onSave).not.toHaveBeenCalled();
  });
});
