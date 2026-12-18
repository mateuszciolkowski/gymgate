import { act, fireEvent, screen } from "@testing-library/react-native";
import { getProfile, saveProfile, setBodyWeight } from "@/db/repositories";
import { outbox } from "@/db/schema";
import { outboxOps, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { applyPull } from "@/sync/apply";
import { operationSchema } from "@/sync/wireFixture";
import { renderThemed } from "@/ui/testUtils";
import { BodyWeightCard, cardText } from "./BodyWeightCard";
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

  it("card text: empty, an earlier entry, today's entry", () => {
    expect(cardText([], "2026-12-18")).toEqual({ primary: "Dodaj dzisiejszą wagę", secondary: null });
    expect(cardText([{ date: "2026-12-15", kg: 80.4 }], "2026-12-18")).toEqual({ primary: "Dodaj dzisiejszą wagę", secondary: "Ostatnio: 80,4 kg · 3 dni temu" });
    expect(cardText([{ date: "2026-12-17", kg: 80 }], "2026-12-18").secondary).toBe("Ostatnio: 80 kg · wczoraj");
    expect(cardText([{ date: "2026-12-18", kg: 80.4 }], "2026-12-18")).toEqual({ primary: "Dziś: 80,4 kg", secondary: "Zmień" });
  });

  it("the card opens the dialog prefilled with the latest entry; a bad value shows the error; Zapisz logs today", async () => {
    setBodyWeight(mockWorld.ctx, "2026-12-15", 80.4);
    await renderThemed(<BodyWeightCard />);
    await fireEvent.press(screen.getByTestId("body-weight-card"));
    expect(screen.getByTestId("body-weight-input").props.value).toBe("80,4");
    await fireEvent.changeText(screen.getByTestId("body-weight-input"), "80,45");
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(screen.getByText("Podaj wagę od 20 do 400 kg (co 0,1 kg)")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("body-weight-input"), "79,9");
    await fireEvent.press(screen.getByTestId("body-weight-save"));
    expect(log()).toEqual([{ date: "2026-12-15", kg: 80.4 }, { date: "2026-12-18", kg: 79.9 }]);
    expect(screen.getByText("Dziś: 79,9 kg")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("body-weight-history"));
    expect(mockRouter.push).toHaveBeenCalledWith("/weight");
  });

  it("weight screen: empty note, stale note, list newest first, delete with Cofnij", async () => {
    const view = await renderThemed(<WeightScreen />);
    expect(screen.getByText("Nie masz jeszcze wpisów wagi.")).toBeOnTheScreen();
    await view.unmount();

    setBodyWeight(mockWorld.ctx, "2026-10-01", 82);
    setBodyWeight(mockWorld.ctx, "2026-11-01", 81.5);
    await renderThemed(<WeightScreen />);
    expect(screen.getByText("Ostatni wpis 47 dni temu — wyniki liczone z wagi mogą być niedokładne.")).toBeOnTheScreen();
    expect(screen.getAllByText(/^\d\d\.\d\d\.\d{4} — /).map((t) => t.props.children)).toEqual(["01.11.2026 — 81,5 kg", "01.10.2026 — 82 kg"]);

    await fireEvent.press(screen.getByTestId("weight-delete-2026-11-01"));
    expect(screen.queryByText("01.11.2026 — 81,5 kg")).toBeNull();
    await fireEvent.press(screen.getByTestId("undo-toast-undo"));
    expect(screen.getByText("01.11.2026 — 81,5 kg")).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId("weight-delete-2026-11-01"));
    await act(() => jest.advanceTimersByTime(5000));
    expect(log()).toEqual([{ date: "2026-10-01", kg: 82 }]);
    expect(weightOps().at(-1)).toMatchObject({ date: "2026-11-01", kg: null });
  });
});
