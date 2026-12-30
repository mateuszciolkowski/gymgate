import { useEffect as mockUseEffect, useState as mockUseState } from "react";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { createPlan, createWorkout, getWorkout } from "@/db/repositories";
import { outboxOps, seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { WorkoutScreen } from "./WorkoutScreen";

jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null }));
jest.mock("react-native-keyboard-controller", () =>
  jest.requireActual("react-native-keyboard-controller/jest"),
);
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
jest.mock("react-native-worklets", () => ({
  ...jest.requireActual("react-native-worklets"),
  scheduleOnRN: (fn: (...a: unknown[]) => void, ...a: unknown[]) => fn(...a),
}));
jest.mock("@/ui/haptics", () => ({ tapHaptic: () => undefined, successHaptic: () => undefined }));
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: { getItemSync: () => null, setItemSync: () => undefined },
}));
const mockRouter = { back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
  usePreventRemove: jest.fn(),
}));
const mockStartRest = jest.fn();
jest.mock("./restTimerStore", () => ({
  startRest: (...a: unknown[]) => mockStartRest(...a),
  useRestTimer: () => null,
  dismissRest: jest.fn(),
  adjustRest: jest.fn(),
  useRestOffer: () => null,
  dismissRestOffer: jest.fn(),
}));

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
// Reads re-run after every write, like the live queries of the app.
const mockListeners = new Set<() => void>();
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => {
    const [, tick] = mockUseState(0);
    mockUseEffect(() => {
      const l = () => tick((n) => n + 1);
      mockListeners.add(l);
      return () => void mockListeners.delete(l);
    }, []);
    return read(mockWorld.ctx.db);
  },
  useAction: () => (run: (ctx: Ctx) => unknown) => {
    const result = run(mockWorld.ctx);
    mockListeners.forEach((l) => l());
    return result;
  },
  useSession: () => ({ session: { api: {} } }),
}));

function world(plan = true) {
  const w = setupWorld({});
  mockWorld.ctx = w.ctx;
  for (const [id, name] of [
    ["e1", "Wyciskanie"],
    ["e2", "Rozpiętki"],
    ["e3", "Przysiad"],
    ["e4", "Martwy ciąg"],
  ])
    seedExercise(w.db, id!, name!);
  const p = plan
    ? createPlan(w.ctx, {
        name: "Klatka",
        exerciseIds: ["e3", "e1", "e2"],
        supersetGroups: { e1: "g1", e2: "g1" },
        isPublic: false,
      })
    : null;
  const workout = createWorkout(w.ctx, { workoutPlanId: p?.id ?? null });
  mockRouter.push.mockClear();
  mockStartRest.mockClear();
  return { ...w, workout, plan: p };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** "⋯" then the entry; the entry opens its window once the menu is gone (up to 400 ms). */
async function openFromMenu(n: number, entry: string) {
  await fireEvent.press(screen.getByTestId(`item-more-${n}`));
  await fireEvent.press(screen.getByTestId(`item-rare-${n}`));
  await fireEvent.press(screen.getByTestId(`${entry}-${n}`));
  await act(async () => {
    jest.advanceTimersByTime(500);
  });
}

const ids = (db: Db, workoutId: string) =>
  getWorkout(db, workoutId)!.items.map((i) => [i.exerciseId, i.supersetGroup ?? null]);

describe("supersets in a workout (#341)", () => {
  it("adding a paired plan exercise adds both, framed 'ZALECANA SUPERSERIA', on one tab", async () => {
    const { db, workout } = world();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await fireEvent.press(screen.getByTestId("plan-empty-add-all"));
    // plan order: Przysiad, then the pair; the pair is added once
    expect(ids(db, workout.id)).toEqual([
      ["e3", null],
      ["e1", "g1"],
      ["e2", "g1"],
    ]);
    expect(
      outboxOps(db)
        .filter((o) => o.type === "item.add")
        .map((o) => o.supersetGroup ?? null),
    ).toEqual([null, "g1", "g1"]);
    expect(screen.getByTestId("item-header-1")).toHaveTextContent(/^1.*Przysiad/);
    await fireEvent.press(screen.getByTestId("workout-tab-2")); // the pair is one screen (ADR 109)
    expect(screen.getByText("⇄ ZALECANA SUPERSERIA")).toBeOnTheScreen();
    expect(screen.getByTestId("workout-tab-2")).toHaveTextContent(/^2-3 Superseria/);
    expect(screen.getByTestId("item-header-2")).toHaveTextContent(/^2.*Wyciskanie/);
    expect(screen.getByTestId("item-header-3")).toHaveTextContent(/^3.*Rozpiętki/);
  });

  it("the rest timer waits for the second exercise of a pair", async () => {
    const { workout } = world();
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await fireEvent.press(screen.getByTestId("plan-empty-add-all"));
    const saveSetOf = async (n: number) => {
      await fireEvent.press(screen.getByTestId(n === 1 ? "workout-tab-1" : "workout-tab-2"));
      if (!screen.queryByTestId(`add-set-${n}`))
        await fireEvent.press(screen.getByTestId(`item-header-${n}`)); // a new exercise opens by itself
      await fireEvent.press(screen.getByTestId(`add-set-${n}`));
      await fireEvent.changeText(screen.getByTestId("draft-weight"), "50");
      await fireEvent.changeText(screen.getByTestId("draft-reps"), "5");
      await fireEvent.press(screen.getByTestId("draft-confirm"));
    };
    await saveSetOf(2); // A1
    expect(mockStartRest).not.toHaveBeenCalled();
    await saveSetOf(3); // A2
    expect(mockStartRest).toHaveBeenCalledTimes(1);
    await saveSetOf(1); // not in a pair
    expect(mockStartRest).toHaveBeenCalledTimes(2);
  });

  it("the dialog links two workout exercises: item.update with only the group, nothing for the plan", async () => {
    const { db, workout, plan } = world(false);
    await act(async () => {
      for (const e of ["e1", "e3", "e4"]) await Promise.resolve(e);
    });
    const { addItem } = jest.requireActual(
      "@/db/repositories",
    ) as typeof import("@/db/repositories");
    for (const e of ["e1", "e3", "e4"]) addItem(mockWorld.ctx, workout.id, e);
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await openFromMenu(1, "item-superset-link");
    expect(screen.getByText("Z czym połączyć Wyciskanie?")).toBeOnTheScreen();
    expect(screen.getByText("W tym treningu")).toBeOnTheScreen();
    expect(screen.queryByText(/^Z planu/)).toBeNull();
    const before = outboxOps(db).length;
    const target = getWorkout(db, workout.id)!.items[2]!;
    await fireEvent.press(screen.getByTestId(`superset-pick-workout-${target.id}`));
    const updates = outboxOps(db).slice(before);
    expect(updates).toHaveLength(2);
    expect(
      updates.map((u) =>
        Object.keys(u)
          .filter((k) => !["type", "at", "opId"].includes(k))
          .sort(),
      ),
    ).toEqual([
      ["id", "supersetGroup"],
      ["id", "supersetGroup"],
    ]);
    expect(updates.every((u) => u.type === "item.update")).toBe(true);
    expect(updates[0]!.supersetGroup).toBe(updates[1]!.supersetGroup);
    expect(plan).toBeNull();
    expect(updates.some((u) => String(u.type).startsWith("plan."))).toBe(false);
    // the second one now stands right after the first
    expect(screen.getByText("⇄ SUPERSERIA")).toBeOnTheScreen();
    expect(screen.getByTestId("item-header-2")).toHaveTextContent(/^2.*Martwy ciąg/);
    // unlink clears both
    await fireEvent.press(screen.getByTestId("item-more-1"));
    await fireEvent.press(screen.getByTestId("item-rare-1"));
    await fireEvent.press(screen.getByTestId("item-superset-unlink-1"));
    expect(ids(db, workout.id).map((r) => r[1])).toEqual([null, null, null]);
    expect(outboxOps(db).slice(-2)).toEqual([
      expect.objectContaining({ type: "item.update", supersetGroup: null }),
      expect.objectContaining({ type: "item.update", supersetGroup: null }),
    ]);
  });

  it("the dialog offers plan exercises not added yet and pairs one of them (new item gets the group)", async () => {
    const { db, workout } = world();
    const { addItem } = jest.requireActual(
      "@/db/repositories",
    ) as typeof import("@/db/repositories");
    addItem(mockWorld.ctx, workout.id, "e3");
    await renderThemed(<WorkoutScreen id={workout.id} />);
    await openFromMenu(1, "item-superset-link");
    expect(screen.getByText("Z planu Klatka")).toBeOnTheScreen();
    const before = outboxOps(db).length;
    await fireEvent.press(screen.getByTestId("superset-pick-plan-e1"));
    const rows = getWorkout(db, workout.id)!.items;
    expect(rows.map((r) => r.exerciseId)).toEqual(["e3", "e1"]);
    expect(rows[0]!.supersetGroup).toBeTruthy();
    expect(rows[1]!.supersetGroup).toBe(rows[0]!.supersetGroup);
    expect(rows[0]!.supersetGroup).not.toBe("g1"); // a new group, not the plan's
    expect(
      outboxOps(db)
        .slice(before)
        .map((o) => o.type),
    ).toEqual(["item.add", "item.update"]); // no plan op
    expect(screen.getByText("⇄ SUPERSERIA")).toBeOnTheScreen(); // made here: not "zalecana"
  });

  it("'+ Dodaj nowe ćwiczenie' opens the picker for pairing with this item", async () => {
    {
      const { workout } = world(false);
      const { addItem } = jest.requireActual(
        "@/db/repositories",
      ) as typeof import("@/db/repositories");
      const item = addItem(mockWorld.ctx, workout.id, "e1");
      await renderThemed(<WorkoutScreen id={workout.id} />);
      await openFromMenu(1, "item-superset-link");
      await fireEvent.press(screen.getByTestId("superset-add-new"));
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: "/exercise-picker",
        params: { workoutId: workout.id, pairWith: item.id },
      });
    }
  });
});
