import { fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { renderThemed } from "@/ui/testUtils";
import { EmptyExercisesModal } from "./EmptyExercisesModal";
import { prepareCompletion, withoutPendingSet } from "./useUndoableSetDelete";

const mk = (id: string, name: string, sets: number) => ({
  id,
  exercise: { name },
  sets: Array.from({ length: sets }, (_, n) => ({ id: `${id}-s${n}` })),
});
type Item = ReturnType<typeof mk>;

/** Mirrors WorkoutScreen: gate, modal, "Usuń puste i zakończ" = delete items then complete (#202). */
function Finish({ items, log }: { items: Item[]; log: string[] }) {
  const [empty, setEmpty] = useState<{ id: string; name: string }[] | null>(null);
  return (
    <>
      <Pressable
        onPress={() => {
          const ready = prepareCompletion(items, null, () => log.push("flush"));
          if (ready.ok) log.push("complete");
          else if (ready.empty.length > 0) setEmpty(ready.empty);
          else log.push(`blocked:${ready.problem}`);
        }}
      >
        <Text>finish</Text>
      </Pressable>
      <EmptyExercisesModal
        names={empty ? empty.map((e) => e.name) : null}
        onClose={() => setEmpty(null)}
        onConfirm={() => {
          for (const e of empty ?? []) log.push(`delete:${e.id}`);
          setEmpty(null);
          log.push("complete");
        }}
      />
    </>
  );
}

describe("finishing with exercises without sets (#202)", () => {
  it("shows the sheet with the names and writes nothing yet", async () => {
    const log: string[] = [];
    await renderThemed(<Finish items={[mk("a", "Wyciskanie", 2), mk("b", "Przysiad", 0), mk("c", "Martwy ciąg", 0)]} log={log} />);
    await fireEvent.press(screen.getByText("finish"));
    expect(screen.getByText("Ćwiczenia bez serii")).toBeOnTheScreen();
    expect(screen.getByText("Przysiad")).toBeOnTheScreen();
    expect(screen.getByText("Martwy ciąg")).toBeOnTheScreen();
    expect(log).toEqual([]);
  });

  it("'Usuń puste i zakończ' removes the empty items, then completes", async () => {
    const log: string[] = [];
    await renderThemed(<Finish items={[mk("a", "Wyciskanie", 2), mk("b", "Przysiad", 0)]} log={log} />);
    await fireEvent.press(screen.getByText("finish"));
    await fireEvent.press(screen.getByText("Usuń puste i zakończ"));
    expect(log).toEqual(["delete:b", "complete"]);
    expect(screen.queryByText("Ćwiczenia bez serii")).toBeNull();
  });

  it("'Wróć do treningu' changes nothing", async () => {
    const log: string[] = [];
    await renderThemed(<Finish items={[mk("a", "Wyciskanie", 2), mk("b", "Przysiad", 0)]} log={log} />);
    await fireEvent.press(screen.getByText("finish"));
    await fireEvent.press(screen.getByText("Wróć do treningu"));
    expect(screen.queryByText("Ćwiczenia bez serii")).toBeNull();
    expect(log).toEqual([]);
  });

  it("a workout with no sets at all keeps the blocking message", async () => {
    const log: string[] = [];
    await renderThemed(<Finish items={[mk("a", "Wyciskanie", 0), mk("b", "Przysiad", 0)]} log={log} />);
    await fireEvent.press(screen.getByText("finish"));
    expect(screen.queryByText("Ćwiczenia bez serii")).toBeNull();
    expect(log[0]).toMatch(/^blocked:Ćwiczenie "Wyciskanie" nie ma żadnych serii/);
  });

  it("an empty workout keeps its message; a pending delete that empties an exercise counts", () => {
    expect(prepareCompletion([], null, jest.fn())).toMatchObject({ ok: false, empty: [] });
    const flush = jest.fn();
    const r = prepareCompletion([mk("a", "A", 2), mk("b", "B", 1)], { id: "b-s0" }, flush);
    expect(r).toMatchObject({ ok: false, empty: [{ id: "b", name: "B" }] });
    expect(flush).not.toHaveBeenCalled();
  });

  it("an exercise swiped away in the undo window is gone for the gate and is written on finish (ADR 014)", () => {
    const flush = jest.fn();
    expect(withoutPendingSet([mk("a", "A", 2), mk("b", "B", 0)], { id: "b", item: true }).map((i) => i.id)).toEqual(["a"]);
    const r = prepareCompletion([mk("a", "A", 2), mk("b", "B", 0)], { id: "b", item: true }, flush);
    expect(r).toMatchObject({ ok: true });
    expect(flush).toHaveBeenCalledTimes(1);
    expect(prepareCompletion([mk("a", "A", 2)], { id: "a", item: true }, jest.fn())).toMatchObject({ ok: false, empty: [] });
  });
});
