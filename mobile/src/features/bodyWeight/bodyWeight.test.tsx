import { act, fireEvent, screen } from "@testing-library/react-native";
import { getProfile, saveProfile, setBodyWeight } from "@/db/repositories";
import { outbox } from "@/db/schema";
import { outboxOps, setupWorld } from "@/db/testing";
import { localDayString } from "@/domain/workoutDates";
import type { Ctx, Db } from "@/db/types";
import { applyPull } from "@/sync/apply";
import { operationSchema } from "@/sync/wireFixture";
import { renderThemed } from "@/ui/testUtils";
import { WeightScreen } from "./WeightScreen";

jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
const mockRouter = { back: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));

const USER = "7b0e8a52-3f0c-4c7e-9a55-0d6c7c1b2a11";
const log = () => getProfile(mockWorld.ctx.db)?.bodyWeights;
const weightOps = () => outboxOps(mockWorld.ctx.db).filter((o) => o.type === "profile.setBodyWeight");

/** Body weight log (#304, ADR 038). */
describe("body weight", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 12) });
    mockWorld.ctx = setupWorld().ctx;
    mockRouter.push.mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it("setBodyWeight updates the local log and sends one day; null removes it", () => {
    const { ctx } = mockWorld;
    setBodyWeight(ctx, "2026-12-18", 80.4);
    setBodyWeight(ctx, "2026-12-10", 81);
    expect(log()).toEqual([{ date: "2026-12-10", kg: 81 }, { date: "2026-12-18", kg: 80.4 }]);
    setBodyWeight(ctx, "2026-12-10", null);
    expect(log()).toEqual([{ date: "2026-12-18", kg: 80.4 }]);
    expect(weightOps()).toMatchObject([
      { id: "u1", date: "2026-12-18", kg: 80.4 },
      { id: "u1", date: "2026-12-10", kg: 81 },
      { id: "u1", date: "2026-12-10", kg: null },
    ]);
    for (const op of weightOps()) expect(operationSchema.safeParse({ ...op, id: USER }).error).toBeUndefined();
  });

  it("pull: an unsent change wins; a login or an older server without the field keeps the log", () => {
    const { ctx } = mockWorld;
    const me = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false };
    const pull = (profile: object) =>
      applyPull(ctx.db, {
        cursor: "2", hasMore: false, resyncRequired: false, deletes: [],
        upserts: { workouts: [], workoutItems: [], workoutSets: [], exercises: [], plans: [], pendingNotes: [], profile: { ...me, activeWorkoutId: null, ...profile } },
      } as never);
    setBodyWeight(ctx, "2026-12-18", 80);
    pull({ bodyWeights: [{ date: "2026-12-01", kg: 90 }] });
    expect(log()).toEqual([{ date: "2026-12-18", kg: 80 }]);
    ctx.db.delete(outbox).run();
    saveProfile(ctx.db, me);
    pull({});
    expect(log()).toEqual([{ date: "2026-12-18", kg: 80 }]);
    pull({ bodyWeights: [{ date: "2026-12-01", kg: 90 }] });
    expect(log()).toEqual([{ date: "2026-12-01", kg: 90 }]);
  });

  it("weight screen: the first weight set right there (ADR 141), stale note, list newest first, delete with Cofnij", async () => {
    const view = await renderThemed(<WeightScreen />);
    await fireEvent.press(screen.getByTestId("first-weight-plus"));
    expect(screen.getByTestId("first-weight-input").props.value).toBe("75,5");
    await fireEvent.changeText(screen.getByTestId("first-weight-input"), "8");
    await fireEvent.press(screen.getByTestId("first-weight-save"));
    expect(screen.getByText("Podaj wagę od 20 do 400 kg (co 0,1 kg)")).toBeOnTheScreen();
    expect(log()).toBeNull();
    await fireEvent.changeText(screen.getByTestId("first-weight-input"), "82,3");
    await fireEvent.press(screen.getByTestId("first-weight-save"));
    expect(log()).toEqual([expect.objectContaining({ kg: 82.3 })]);
    mockWorld.ctx = setupWorld().ctx;
    await view.unmount();

    setBodyWeight(mockWorld.ctx, "2026-10-01", 82);
    setBodyWeight(mockWorld.ctx, "2026-11-01", 81.5);
    await renderThemed(<WeightScreen />);
    expect(screen.getByText("Ostatni wpis 47 dni temu. Wyniki liczone z wagi mogą być niedokładne.")).toBeOnTheScreen();
    expect(screen.getAllByText(/^\d\d\.\d\d\.\d{4}: /).map((t) => t.props.children)).toEqual(["01.11.2026: 81,5 kg", "01.10.2026: 82 kg"]);

    await fireEvent.press(screen.getByTestId("weight-delete-2026-11-01"));
    expect(screen.queryByText("01.11.2026: 81,5 kg")).toBeNull();
    await fireEvent.press(screen.getByTestId("undo-toast-undo"));
    expect(screen.getByText("01.11.2026: 81,5 kg")).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId("weight-delete-2026-11-01"));
    await act(() => jest.advanceTimersByTime(5000));
    expect(log()).toEqual([{ date: "2026-10-01", kg: 82 }]);
    expect(weightOps().at(-1)).toMatchObject({ date: "2026-11-01", kg: null });
  });

  it("a weight typed for a day whose delete still waits for 'Cofnij' stays", async () => {
    const day = localDayString(new Date());
    setBodyWeight(mockWorld.ctx!, day, 82);
    const only = await renderThemed(<WeightScreen />);
    await fireEvent.press(screen.getByTestId(`weight-delete-${day}`));
    await fireEvent.changeText(screen.getByTestId("first-weight-input"), "80");
    await fireEvent.press(screen.getByTestId("first-weight-save"));
    await act(() => jest.advanceTimersByTime(5000));
    expect(log()).toEqual([{ date: day, kg: 80 }]);
    await only.unmount();

    setBodyWeight(mockWorld.ctx!, "2026-01-01", 85);
    await renderThemed(<WeightScreen />);
    await fireEvent.press(screen.getByTestId(`weight-delete-${day}`));
    await fireEvent.press(screen.getAllByTestId("weight-add")[0]!);
    await fireEvent.changeText(screen.getByTestId("body-weight-input"), "79");
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    await act(() => jest.advanceTimersByTime(5000));
    expect(log()).toEqual([{ date: "2026-01-01", kg: 85 }, { date: day, kg: 79 }]);
  });
});
