import { describe, expect, it } from "vitest";
import fixture from "../../../shared/parity/personSets.json";
import type { PersonSettings } from "./personSettings";
import type { RepRange } from "./progression";
import { personSets, personSetsChange } from "./personSets";

type Shown = { name: string; settings: PersonSettings; exercise: Parameters<typeof personSets>[1]; usualReps?: number; text: string; suggests: boolean | null };
type Change = { name: string; settings: PersonSettings; range: RepRange | null; sets: number | null; suggests: boolean; change: unknown };

describe("personSets (shared/parity/personSets.json)", () => {
  it.each(fixture.shown as unknown as Shown[])("$name", ({ settings, exercise, usualReps, text, suggests }) => {
    expect(personSets(settings, exercise, usualReps)).toMatchObject({ text, suggests });
  });
  it.each(fixture.changes as unknown as Change[])("sends: $name", ({ settings, range, sets, suggests, change }) => {
    expect(personSetsChange(settings, "e", range, sets, suggests)).toEqual(change);
  });
});
