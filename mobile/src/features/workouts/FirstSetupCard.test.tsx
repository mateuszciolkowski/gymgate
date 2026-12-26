import { fireEvent, screen } from "@testing-library/react-native";
import { getProfile } from "@/db/repositories";
import { setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { loadBodyGender, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadWeightStep, loadWeightTracking, setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { FirstSetupCard } from "./FirstSetupCard";

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));

const tap = (id: string) => fireEvent.press(screen.getByTestId(`first-setup-${id}`));
let kv: Map<string, string>;

describe("FirstSetupCard (ADR 103)", () => {
  beforeEach(() => {
    kv = new Map();
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
    mockWorld.ctx = setupWorld().ctx;
  });
  afterEach(() => setProgressionStore(null));

  it("one tap keeps the defaults and saves nothing", async () => {
    const onDone = jest.fn();
    await renderThemed(<FirstSetupCard onDone={onDone} />);
    await tap("default");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(kv.size).toBe(0);
  });

  it("every answer lands in the settings, the goal on the account", async () => {
    const onDone = jest.fn();
    await renderThemed(<FirstSetupCard onDone={onDone} />);
    for (const id of ["start", "4", "1", "120", "5", "1", "female"]) await tap(id);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(getProfile(mockWorld.ctx.db)?.weeklyGoals?.at(-1)?.goal).toBe(4);
    expect([loadProgressionSettings().enabled, loadRestEnabled(), loadRestSeconds(), loadWeightStep(), loadWeightTracking(false), loadBodyGender()]).toEqual([true, true, 120, 5, true, "female"]);
  });

  it("skipping leaves the setting as it was, going back shows the answer", async () => {
    await renderThemed(<FirstSetupCard onDone={jest.fn()} />);
    for (const id of ["start", "skip", "1", "skip", "back", "back"]) await tap(id);
    expect(screen.getByRole("header")).toHaveTextContent("Podpowiadać, kiedy dołożyć ciężar?");
    expect(screen.getByTestId("first-setup-1")).toBeSelected();
    expect(loadRestEnabled()).toBe(false);
  });
});
