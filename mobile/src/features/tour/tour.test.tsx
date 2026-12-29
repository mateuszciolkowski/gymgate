import { useEffect } from "react";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { View } from "react-native";
import type { Workout } from "@/domain/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { THEME_NAMES } from "@/theme";
import { onTourTargetUsed, tourTarget } from "@/ui";
import { BottomBar } from "@/ui/navigation/BottomBar";
import { renderThemed } from "@/ui/testUtils";
import { TourGuide, TutorialModal, useRunTour } from ".";

const mockAt = { segments: ["(app)", "(tabs)", "home"], pathname: "/home" };
const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn((path: string | { params: { id: string } }) => {
    if (typeof path !== "string") return;
    mockAt.segments = /^\/(program-edit|plan-form)$/.test(path) ? ["(app)", path.slice(1)] : ["(app)", "(tabs)", path.slice(1)];
    mockAt.pathname = path;
  }),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useSegments: () => mockAt.segments, useGlobalSearchParams: () => ({}), usePathname: () => mockAt.pathname }));
jest.mock("@/providers", () => ({ useDb: () => ({ db: null, userId: "u1" }) }));
const mockActive: { id: string | null } = { id: null };
jest.mock("@/db/repositories", () => ({ getActiveWorkoutId: () => mockActive.id }));
const mockData = { finished: false, plans: [] as { creatorUserId: string }[] };
jest.mock("@/features/workouts/queries", () => ({ useHasFinishedWorkout: () => mockData.finished, usePlansForNewWorkout: () => mockData.plans }));

/** Jest has no layout, so the marked views report a place of their own. */
const place = (id: Parameters<typeof tourTarget>[0]) => tourTarget(id).ref({ measureInWindow: (cb) => cb(100, 700, 50, 44) });
const workout = (sets: number) => ({ id: "w1", items: [{ sets: Array(sets).fill({}) }] }) as unknown as Workout;
const step = () => screen.queryByTestId(/^tour-(train|plans|exercises|history|home|ready|day|use|create|newday|pick|save|another|plan|start|add|set|finish|match|search|parts|open|newex|stats|streak|weights|training|hints|rest)$/)?.props.testID ?? null;
// The bubble is modal on a stop, so what lies beside it is hidden from the screen reader.
const hidden = { includeHiddenElements: true };
const press = (id: string) => fireEvent.press(screen.getByTestId(id, hidden));

/** The user presses the lit button: it tells the guide and does its own work. */
const pressLit = (id: Parameters<typeof tourTarget>[0], work?: string) =>
  act(async () => {
    tourTarget(id).onTouchEnd({} as never);
    if (work) mockRouter.navigate(work);
  });
let run: ReturnType<typeof useRunTour>;
function Guide({ active }: { active: Workout | null }) {
  const r = useRunTour();
  useEffect(() => void (run = r));
  return <TourGuide active={active} />;
}

describe("the guide (ADR 100)", () => {
  let gone: (() => void)[] = [];
  beforeEach(() => {
    jest.useFakeTimers();
    const kv = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
    Object.assign(mockAt, { segments: ["(app)", "(tabs)", "home"], pathname: "/home" });
    Object.assign(mockData, { finished: false, plans: [] });
    mockActive.id = null;
    gone = (["train", "plans", "exercises", "history", "home", "ready", "day", "use", "create", "newday", "pick", "save", "another", "plan", "match", "training", "hints", "rest", "stats", "streak", "weights", "set"] as const).map((id) => place(id)!);
    jest.clearAllMocks();
  });
  afterEach(() => {
    gone.forEach((off) => off());
    setProgressionStore(null);
    jest.useRealTimers();
  });

  it("the lit button works as always and the next one lights up; 'Dalej' presses it for the user", async () => {
    await renderThemed(<Guide active={null} />);
    expect(step()).toBe("tour-plans");
    expect(screen.getAllByTestId("tour-cover", hidden)).toHaveLength(4);
    // On a real iPhone the dim layer took the tap meant for the lit button.
    expect(screen.getByTestId("tour-dim", hidden).props.pointerEvents).toBe("none");
    await pressLit("plans", "/plans");
    expect(step()).toBe("tour-exercises");
    await press("tour-next");
    expect([step(), mockAt.pathname]).toEqual(["tour-history", "/exercises"]);
    await press("tour-next");
    await press("tour-next");
    expect([step(), mockAt.pathname]).toEqual(["tour-plan", "/home"]);
    expect(screen.queryByTestId("tour-cover", hidden)).toBeNull();
    await pressLit("plan");
    expect(step()).toBeNull();
  });

  it("'Pomiń samouczek' ends all of it", async () => {
    await renderThemed(<Guide active={null} />);
    await press("tour-skip");
    expect(step()).toBeNull();
  });

  it("someone who trained before runs a chosen tutorial of the side menu", async () => {
    mockData.finished = true;
    Object.assign(mockAt, { segments: ["(app)", "(tabs)", "settings"], pathname: "/settings" });
    await renderThemed(<Guide active={null} />);
    expect(step()).toBeNull();
    await act(async () => run("plans"));
    expect([step(), mockAt.pathname]).toEqual(["tour-plans", "/home"]);
    await pressLit("plans", "/plans");
    await pressLit("ready");
    expect(step()).toBe("tour-match");
    await press("tour-next");
    expect(step()).toBe("tour-day");
    await press("tour-next");
    await pressLit("use");
    expect(step()).toBe("tour-create");
    await pressLit("create", "/program-edit");
    expect(step()).toBe("tour-newday");
    await pressLit("newday", "/plan-form");
    expect(step()).toBe("tour-pick");
    await pressLit("pick");
    expect(step()).toBe("tour-save");
    await pressLit("save", "/program-edit");
    expect(step()).toBe("tour-another");
    await pressLit("another", "/plans");
    expect(step()).toBe("tour-home");
    expect(screen.queryByTestId("tour-skip", hidden)).toBeNull();
    await press("tour-next");
    expect(step()).toBeNull();
    await act(async () => run("workout"));
    await press("tour-next");
    expect(mockRouter.push).toHaveBeenCalledWith("/workout-new");
  });

  it("'Samouczek' lists the tutorials; the one about hints begins in Ustawienia and goes into its screen (ADR 116)", async () => {
    mockData.finished = true;
    const close = jest.fn();
    await renderThemed(<><TutorialModal isOpen onClose={close} /><Guide active={null} /></>);
    for (const id of ["app", "plans", "workout", "exercises", "progress"]) expect(screen.getByTestId(`tutorial-${id}`)).toBeOnTheScreen();
    await press("tutorial-hints");
    expect(close).toHaveBeenCalledTimes(1);
    expect([step(), mockAt.pathname]).toEqual(["tour-training", "/settings"]);
    Object.assign(mockAt, { segments: ["(app)", "training-settings"], pathname: "/training-settings" });
    await pressLit("training");
    expect(step()).toBe("tour-hints");
    await press("tour-next");
    expect(step()).toBe("tour-rest");
    await press("tour-next");
    expect(step()).toBeNull();
  });

  it("'Historia i postępy' goes from Historia to Statystyki", async () => {
    mockData.finished = true;
    await renderThemed(<Guide active={null} />);
    await act(async () => run("progress"));
    await pressLit("history", "/trainings");
    expect(step()).toBe("tour-stats");
    await pressLit("stats", "/stats");
    expect(step()).toBe("tour-streak");
    await press("tour-next");
    await press("tour-next");
    expect(step()).toBe("tour-home");
  });

  it("'Pierwszy trening' goes to the workout in progress", async () => {
    mockActive.id = "w1";
    await renderThemed(<Guide active={workout(0)} />);
    await act(async () => run("workout"));
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: "w1" } });
  });

  it("in a workout it points at the first set; without the button on the screen nothing shows", async () => {
    Object.assign(mockAt, { segments: ["(app)", "workout", "[id]"], pathname: "/workout/w1" });
    await renderThemed(<Guide active={workout(0)} />);
    expect(step()).toBe("tour-set");
    gone.pop()!();
    await act(async () => void jest.advanceTimersByTime(200));
    expect(step()).toBeNull();
  });

  it("the bar carries the marks of the tab steps", async () => {
    await renderThemed(<View><BottomBar activeTab="home" onTabPress={() => undefined} onAddWorkout={() => undefined} /></View>);
    const used: string[] = [];
    const off = onTourTargetUsed((id) => used.push(id));
    for (const id of ["bar-new-workout", "bar-tab-plans", "bar-tab-exercises", "bar-tab-trainings", "bar-tab-home"]) await fireEvent(screen.getByTestId(id), "touchEnd");
    off();
    expect(used).toEqual(["train", "plans", "exercises", "history", "home"]);
  });

  it.each(THEME_NAMES)("draws in the theme %s", async (name) => {
    await renderThemed(<TourGuide active={null} />, name);
    expect(step()).toBe("tour-plans");
  });
});
