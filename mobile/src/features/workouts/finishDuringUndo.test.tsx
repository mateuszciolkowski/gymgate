import { act, fireEvent, screen } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";
import { renderThemed } from "@/ui/testUtils";
import { UNDO_DELAY_MS, prepareCompletion, useUndoableSetDelete } from "./useUndoableSetDelete";

const mkSet = (id: string) => ({ id });
const item = (sets: { id: string }[]) => ({ id: "i1", exercise: { name: "Wyciskanie" }, sets });

/** Mirrors WorkoutScreen.finish: the completion gate, then the completion write (#188). */
function Finish({ sets, log }: { sets: { id: string }[]; log: string[] }) {
  const { pending, request, flush } = useUndoableSetDelete((p) => void log.push(`delete:${p.id}`));
  return (
    <>
      <Pressable onPress={() => request({ id: "s1" })}>
        <Text>delete</Text>
      </Pressable>
      <Pressable
        onPress={() => {
          const ready = prepareCompletion([item(sets)], pending, flush);
          log.push(ready.ok ? `complete:${ready.items[0].sets.length}` : `blocked:${ready.problem}`);
        }}
      >
        <Text>finish</Text>
      </Pressable>
    </>
  );
}

describe("finishing during the undo window (#188)", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("blocks completion when the only set of an exercise is pending delete, and writes nothing after", async () => {
    const log: string[] = [];
    await renderThemed(<Finish sets={[mkSet("s1")]} log={log} />);
    await fireEvent.press(screen.getByText("delete"));
    await fireEvent.press(screen.getByText("finish"));
    expect(log).toHaveLength(1);
    expect(log[0]).toMatch(/^blocked:Ćwiczenie "Wyciskanie" nie ma żadnych serii/);
  });

  it("deletes before completing, the summary excludes the set, and no second delete follows", async () => {
    const log: string[] = [];
    await renderThemed(<Finish sets={[mkSet("s1"), mkSet("s2")]} log={log} />);
    await fireEvent.press(screen.getByText("delete"));
    await fireEvent.press(screen.getByText("finish"));
    expect(log).toEqual(["delete:s1", "complete:1"]);
    await act(async () => {
      jest.advanceTimersByTime(UNDO_DELAY_MS * 2);
    });
    expect(log).toEqual(["delete:s1", "complete:1"]);
  });
});
