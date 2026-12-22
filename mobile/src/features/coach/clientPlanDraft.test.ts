import type { WorkoutPlan } from "@/domain/types";
import { groupPlanDays } from "@/domain/planDays";
import { copyAsDraft, discardDraft, draftChanges, draftError, draftFromGroup, draftNotice, emptyDraft, hasChanges, isSamePlan, loadDrafts, publishBody, rebaseDraft, saveDraft, withoutUnknownAlternatives } from "./clientPlanDraft";

const mockStore = new Map<string, string>();
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockStore.get(k) ?? null,
    setItemSync: (k: string, v: string) => {
      if (v.includes("za duży")) throw new Error("full");
      mockStore.set(k, v);
    },
    removeItemSync: (k: string) => mockStore.delete(k),
    getAllKeysSync: () => [...mockStore.keys()],
  },
}));
let mockUuid = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `new-${++mockUuid}` }));

const item = (id: string, over = {}) => ({ id: `i-${id}`, exerciseId: id, orderInPlan: 0, exercise: { id, name: `Ćw ${id}`, muscleGroups: [] }, alternativeExerciseIds: [], supersetGroup: null, ...over });
const row = (id: string, dayName: string | null, exercises: unknown[], over = {}) =>
  ({
    id, name: dayName ? `FBW - ${dayName}` : "Solo", shortName: null, currentVersion: 2, updatedAt: `2026-12-2${id}T10:00:00.000Z`, dayOptional: false,
    programId: dayName ? "prog" : null, programName: dayName ? "FBW" : null, dayName, dayOrder: Number(id),
    items: exercises.map((e, orderInPlan) => ({ ...(e as object), orderInPlan })), ...over,
  }) as unknown as WorkoutPlan;
const group = (...rows: WorkoutPlan[]) => groupPlanDays(rows)[0]!;
const names = (...ids: string[]) => new Map(ids.map((id) => [id, `Ćw ${id}`]));
const known = names("s", "b", "r");
const fbw = () => group(row("1", "A", [item("s", { alternativeExerciseIds: ["b", "gone"] }), item("b")]), row("2", "B", [item("r")]));

beforeEach(() => mockStore.clear());

describe("clientPlanDraft", () => {
  it("an untouched plan has nothing to send, even with an alternative that no longer exists", () => {
    const d = draftFromGroup(fbw(), known);
    expect(d).toMatchObject({ planKey: "prog", name: "FBW", oneDay: false });
    expect(hasChanges(d)).toBe(false);
    expect(publishBody(d)).toEqual({
      planKey: "prog", name: "FBW", activate: false,
      base: [{ id: "1", updatedAt: "2026-12-21T10:00:00.000Z" }, { id: "2", updatedAt: "2026-12-22T10:00:00.000Z" }],
      days: [
        { id: "1", dayName: "A", shortName: null, dayOptional: false, exerciseIds: ["s", "b"], alternatives: { s: ["b"], b: [] }, supersetGroups: {} },
        { id: "2", dayName: "B", shortName: null, dayOptional: false, exerciseIds: ["r"], alternatives: { r: [] }, supersetGroups: {} },
      ],
    });
  });

  it("counts the changed days and says what the trainee will read", () => {
    const d = draftFromGroup(fbw(), known);
    d.days[1]!.items = [{ exerciseId: "s", name: "Ćw s", muscleGroups: [] }];
    expect(draftChanges(d).days).toHaveLength(1);
    expect(draftNotice(d)).toEqual({ title: "FBW: wersja 3", days: [{ name: "B", lines: ["+ Ćw s", "− Ćw r"] }], notes: [] });
  });

  it("a name alone is a change without a version", () => {
    const d = { ...draftFromGroup(fbw(), known), name: "Siła" };
    expect(hasChanges(d)).toBe(true);
    expect(draftNotice(d)).toEqual({ title: "Siła", days: [], notes: ["Poprzednia nazwa planu: FBW"] });
  });

  it("a one-day plan stays one: its name is the plan's and dayName is null", () => {
    const d = { ...draftFromGroup(group(row("1", null, [item("s")])), known), name: "Solo 2" };
    expect(d.oneDay).toBe(true);
    expect(publishBody(d)).toMatchObject({ planKey: "1", name: "Solo 2", days: [{ id: "1", dayName: null }] });
    expect(draftChanges(d).days).toMatchObject([{ name: "Solo 2", renamedFrom: "Solo" }]);
  });

  it("a copy of the coach's plan is a new plan without alternatives the trainee does not have", () => {
    const d = copyAsDraft(fbw(), names("s", "r"), names("s", "b", "r", "gone"));
    expect(publishBody(d)).toMatchObject({ planKey: null, base: [], days: [{ id: null, dayName: "A", alternatives: { s: [] } }, { id: null, dayName: "B" }] });
    expect(d.note).toBe("Bez alternatyw, których ta osoba nie ma: Ćw b, Ćw gone");
    expect(draftNotice(d).title).toBe("Nowy plan: FBW");
    expect(draftError(d, names("s", "r"))).toBe("Zamień ćwiczenia, których ta osoba nie ma: Ćw b");
    expect(withoutUnknownAlternatives(draftFromGroup(fbw(), known), known).note).toBeUndefined();
  });

  it("a superset split by a reorder is not sent", () => {
    const d = draftFromGroup(group(row("1", "A", [item("s", { supersetGroup: "g" }), item("r"), item("b", { supersetGroup: "g" })])), known);
    expect(publishBody(d).days[0]!.supersetGroups).toEqual({});
  });

  it("says what must be fixed before sending", () => {
    const d = draftFromGroup(fbw(), known);
    expect(draftError(d, known)).toBeNull();
    expect(draftError({ ...d, name: "ab" }, known)).toBe("Nazwa planu musi mieć co najmniej 3 znaki");
    expect(draftError({ ...d, days: [] }, known)).toBe("Dodaj co najmniej jeden dzień");
    expect(draftError({ ...d, days: [d.days[0]!, { ...d.days[1]!, name: " a " }] }, known)).toBe("Nazwy dni nie mogą się powtarzać");
    expect(draftError({ ...d, days: [{ ...d.days[0]!, name: " " }] }, known)).toBe("Podaj nazwę dnia");
    expect(draftError({ ...d, days: [{ ...d.days[0]!, items: [] }] }, known)).toBe("Dzień „A” nie ma ćwiczeń");
    expect(draftError(d, names("s", "b"))).toBe("Zamień ćwiczenia, których ta osoba nie ma: Ćw r");
  });

  it("„Zastąp moją wersją” keeps the coach's days on the plan as it is now", () => {
    const d = draftFromGroup(fbw(), known);
    const now = group(row("1", "A", [item("r")], { currentVersion: 5, updatedAt: "2026-12-22T12:00:00.000Z" }), row("3", "C", [item("s")]));
    const r = rebaseDraft(d, now, known);
    expect(publishBody(r)).toMatchObject({
      planKey: "prog",
      base: [{ id: "1", updatedAt: "2026-12-22T12:00:00.000Z" }, { id: "3" }],
      days: [{ id: "1", exerciseIds: ["s", "b"] }, { id: null, dayName: "B" }],
    });
    expect(draftNotice(r).title).toBe("FBW: wersja 6");
    expect(draftNotice(r).days.map((x) => x.name)).toContain("Usunięty dzień: C");
    // The trainee deleted the whole plan: it is sent as a new one.
    expect(publishBody(rebaseDraft(d, null, known))).toMatchObject({ planKey: null, base: [], days: [{ id: null }, { id: null }] });
  });

  it("recognises a plan that already is what the draft says", () => {
    const d = draftFromGroup(fbw(), known);
    expect(isSamePlan(d, fbw(), known)).toBe(true);
    expect(isSamePlan({ ...d, name: "Inny" }, fbw(), known)).toBe(false);
    expect(isSamePlan({ ...d, days: [d.days[1]!, d.days[0]!] }, fbw(), known)).toBe(false);
  });

  it("drafts are kept per coach, trainee and plan", () => {
    const d = { ...draftFromGroup(fbw(), known), name: "Siła" };
    expect(saveDraft("coach", "ola", d)).toBe(true);
    saveDraft("coach", "ola", emptyDraft("Nowy A"));
    saveDraft("coach", "ola", emptyDraft("Nowy B"));
    expect(loadDrafts("coach", "ola").map((x) => x.name).sort()).toEqual(["Nowy A", "Nowy B", "Siła"]);
    expect(loadDrafts("coach", "ola").find((x) => x.key === "prog")).toEqual(d);
    expect(loadDrafts("coach", "ewa")).toEqual([]);
    expect(loadDrafts("other", "ola")).toEqual([]);
    discardDraft("coach", "ola", "prog");
    expect(loadDrafts("coach", "ola")).toHaveLength(2);
    mockStore.set("gymgate_coach_draft:coach:ola:prog", "{broken");
    expect(loadDrafts("coach", "ola")).toHaveLength(2);
    expect(saveDraft("coach", "ola", { ...d, name: "za duży" })).toBe(false);
  });
});
