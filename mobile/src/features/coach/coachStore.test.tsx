import { act, renderHook } from "@testing-library/react-native";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { setIsCoach, useIsCoach } from "./coachStore";

describe("coachStore", () => {
  it("knows at once after a restart that this account is a coach, and forgets it at logout (#504)", async () => {
    const saved = new Map([["gymgate_is_coach", "1"]]);
    setProgressionStore({ getItemSync: (k) => saved.get(k) ?? null, setItemSync: (k, v) => void saved.set(k, v) });
    const { result } = await renderHook(() => useIsCoach());
    expect(result.current).toBe(true);
    await act(async () => setIsCoach(false));
    expect(result.current).toBe(false);
    expect(saved.get("gymgate_is_coach")).toBe("0");
  });
});
