import { act, fireEvent, screen } from "@testing-library/react-native";
import type { WorkoutItem } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { UndoToast } from "./UndoToast";
import { UNDO_DELAY_MS, type PendingDelete, useUndoableSetDelete } from "./useUndoableSetDelete";
import { WorkoutItemCard } from "./WorkoutItemCard";
import { SWIPE_COLLAPSE_MS, SWIPE_OUT_MS } from "@/domain/swipeDelete";

/** Slide out plus collapse, after which the row is handed to onDelete. */
const ANIM = SWIPE_OUT_MS + SWIPE_COLLAPSE_MS;

// The pan handler configs are captured so the test can drive the gesture the way the native side would.
const mockPans: { onUpdate: (e: unknown) => void; onDeactivate: (e: unknown) => void; enabled?: boolean }[] = [];
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: (config: { onUpdate: (e: unknown) => void; onDeactivate: (e: unknown) => void; enabled?: boolean }) => {
    mockPans.push(config);
    return {};
  },
}));
jest.mock("react-native-worklets", () => ({ ...jest.requireActual("react-native-worklets"), scheduleOnRN: (fn: (...a: unknown[]) => void, ...a: unknown[]) => fn(...a) }));

const stamp = "2026-01-01T10:00:00.000Z";
const set = (id: string, n: number) => ({ id, itemId: "i1", setNumber: n, weight: "60", repetitions: 8, createdAt: stamp, updatedAt: stamp });
const item: WorkoutItem = {
  id: "i1",
  workoutId: "w1",
  exerciseId: "e1",
  orderInWorkout: 1,
  createdAt: stamp,
  updatedAt: stamp,
  exercise: { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] },
  sets: [set("s1", 1), set("s2", 2)],
};

/** The card wired like WorkoutScreen: row hidden while pending, toast, deferred delete. */
function Harness({ commit }: { commit: (pending: PendingDelete) => void }) {
  const { pending, request, undo } = useUndoableSetDelete(commit);
  const shown = pending ? { ...item, sets: item.sets.filter((s) => s.id !== pending.id) } : item;
  return (
    <>
      <WorkoutItemCard
        item={shown}
        number={1}
        canEdit
        isExpanded
        onToggle={jest.fn()}
        onAddSet={jest.fn()}
        onUpdateSet={jest.fn()}
        onDeleteSet={(id) => request({ id })}
        onDeleteItem={jest.fn()}
        onUpdateNotes={jest.fn()}
      />
      {pending ? <UndoToast message="Usunięto serię" onUndo={undo} bottom={0} /> : null}
    </>
  );
}

const layout = (row: ReturnType<typeof screen.getAllByTestId>[number]) =>
  fireEvent(row, "layout", { nativeEvent: { layout: { width: 300, height: 50, x: 0, y: 0 } } });

/** Drags the row `index` right by `dx` from `startX` and lets go. */
const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

async function swipe(index: number, dx: number, startX = 80, dy = 0) {
  const pan = mockPans[index];
  const e = { absoluteX: startX + dx, translationX: dx, translationY: dy };
  await act(async () => {
    pan.onUpdate(e);
    pan.onDeactivate(e);
  });
}

/** The swipe rows of the sets; the first one is the exercise card around them. */
const setRows = () => screen.getAllByTestId("swipe-row").slice(1);

describe("swipe right to delete a set (#146)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPans.length = 0;
  });
  afterEach(() => jest.useRealTimers());

  async function setup() {
    const commit = jest.fn();
    await renderThemed(<Harness commit={commit} />);
    for (const row of screen.getAllByTestId("swipe-row")) await layout(row);
    // The latest registered pans belong to the two rows (older entries come from earlier renders).
    mockPans.splice(0, mockPans.length - 2);
    return commit;
  }

  it("hides the row with a toast, Cofnij restores it without deleting", async () => {
    const commit = await setup();
    await swipe(0, 200);
    await advance(ANIM);
    expect(setRows()).toHaveLength(1);
    expect(screen.getByText("Usunięto serię")).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Cofnij"));
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usunięto serię")).toBeNull();
    await advance(UNDO_DELAY_MS * 2);
    expect(commit).not.toHaveBeenCalled();
  });

  it("deletes exactly once when the timer ends", async () => {
    const commit = await setup();
    await swipe(0, 200);
    await advance(ANIM);
    expect(commit).not.toHaveBeenCalled();
    await advance(UNDO_DELAY_MS);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith({ id: "s1" });
    expect(screen.queryByText("Usunięto serię")).toBeNull();
  });

  it("a short swipe, a vertical drag and a drawer-edge start do nothing", async () => {
    const commit = await setup();
    await swipe(0, 30); // under half the button: snaps back
    await swipe(0, 200, 80, 200); // mostly vertical
    await swipe(0, 200, 10); // starts in the drawer edge zone
    await advance(UNDO_DELAY_MS + ANIM);
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usunięto serię")).toBeNull();
    expect(commit).not.toHaveBeenCalled();
  });

  it("'Usuń serię' in the set's editor deletes without a question, with Cofnij (ADR 023, 076)", async () => {
    const commit = await setup();
    expect(screen.queryByText("Usuń serię")).toBeNull();
    await fireEvent.press(screen.getByTestId("set-edit-1"));
    await fireEvent.press(screen.getByTestId("set-1-delete"));
    expect(setRows()).toHaveLength(1);
    await fireEvent.press(screen.getByText("Cofnij"));
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usuń serię")).toBeNull();
    await fireEvent.press(screen.getByTestId("set-edit-1"));
    await fireEvent.press(screen.getByTestId("set-1-delete"));
    await advance(UNDO_DELAY_MS);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("a partial swipe leaves the red button open; tapping it deletes (ADR 015)", async () => {
    const commit = await setup();
    await swipe(0, 100);
    await advance(ANIM);
    expect(setRows()).toHaveLength(2);
    expect(screen.queryByText("Usunięto serię")).toBeNull();

    await fireEvent.press(screen.getAllByTestId("swipe-delete").at(-2)!);
    await advance(ANIM);
    expect(setRows()).toHaveLength(1);
    expect(screen.getByText("Usunięto serię")).toBeOnTheScreen();
    await advance(UNDO_DELAY_MS);
    expect(commit).toHaveBeenCalledWith({ id: "s1" });
  });

  it("a tap on an open row closes it without deleting", async () => {
    const commit = await setup();
    await swipe(0, 100);
    await fireEvent.press(screen.getByTestId("swipe-close"));
    expect(screen.queryByTestId("swipe-close")).toBeNull();
    await advance(ANIM + UNDO_DELAY_MS);
    expect(commit).not.toHaveBeenCalled();
  });
});

describe("swipe on a whole exercise card (ADR 015)", () => {
  beforeEach(() => {
    mockPans.length = 0;
  });

  const renderCard = (isExpanded: boolean) =>
    renderThemed(
      <WorkoutItemCard
        item={item}
        number={1}
        canEdit
        isExpanded={isExpanded}
        onToggle={jest.fn()}
        onAddSet={jest.fn()}
        onUpdateSet={jest.fn()}
        onDeleteSet={jest.fn()}
        onDeleteItem={jest.fn()}
        onUpdateNotes={jest.fn()}
      />,
    );

  it("swipes while collapsed", async () => {
    await renderCard(false);
    expect(mockPans.at(-1)!.enabled).toBe(true);
  });

  it("does not swipe while expanded; only its sets do", async () => {
    await renderCard(true);
    // Last render: the card's pan, then one per set.
    const last = mockPans.slice(-3);
    expect(last.map((p) => p.enabled)).toEqual([false, true, true]);
  });
});

