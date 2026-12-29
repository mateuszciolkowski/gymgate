import { screen } from "@testing-library/react-native";
import { localDayNumber, weekIndex } from "@/domain/weeklyStreak";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { StreakButton, WEEK_SEEN_KEY } from "./StreakButton";

const weeks = [{ label: "Ten tydzień", count: 3, goal: 3 }] as never;
const streak = (currentWeekDone: boolean) => ({ streak: 5, currentWeekDone, currentWeekCount: currentWeekDone ? 3 : 2 }) as never;
const style = () => JSON.stringify(screen.getByText("5").parent?.props.style);

describe("StreakButton (#613)", () => {
  const kv = new Map<string, string>();
  const write = jest.fn((k: string, v: string) => void kv.set(k, v));
  beforeEach(() => {
    kv.clear();
    write.mockClear();
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: write });
  });
  afterEach(() => setProgressionStore(null));

  it("the reached goal plays once per week", async () => {
    const { unmount } = await renderThemed(<StreakButton streak={streak(true)} weeks={weeks} />);
    expect(kv.get(WEEK_SEEN_KEY)).toBe(String(weekIndex(localDayNumber(new Date()))));
    expect(style()).toContain('"opacity":0');
    await unmount();
    await renderThemed(<StreakButton streak={streak(true)} weeks={weeks} />);
    expect(style()).toContain('"opacity":1');
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("before the goal nothing is noted", async () => {
    await renderThemed(<StreakButton streak={streak(false)} weeks={weeks} />);
    expect(write).not.toHaveBeenCalled();
  });
});
