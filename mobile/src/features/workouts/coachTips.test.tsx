import { act, renderHook } from "@testing-library/react-native";
import { addItem, addSet, completeWorkout, createWorkout, getProfile } from "@/db/repositories";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import type { CoachTips } from "@/domain/coachTip";
import { applyPull } from "@/sync/apply";
import { emptyPull } from "@/sync/testApi";
import { useWorkoutScreen } from "./queries";

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));

const me = { id: "u1", email: "t@t.pl", firstName: "T", lastName: "T", phone: null, isAdmin: false, activeWorkoutId: null };
const pull = (coachTips?: CoachTips | null) => emptyPull({ upserts: { ...emptyPull().upserts, profile: { ...me, coachTips } } });
const tips: CoachTips = { s: { weight: 62.5, reps: 8, note: "Kolana", at: "2026-01-01T10:00:00.000Z" } };
const shown = async (id: string) => (await renderHook(() => useWorkoutScreen(id))).result.current.coachTips;

it("what the coach asks for comes with a pull, holds for one workout and is then used (ADR 177)", async () => {
  const { db, ctx } = setupWorld();
  mockWorld.ctx = ctx;
  seedExercise(db, "s", "Przysiad");
  applyPull(db, pull(tips));
  applyPull(db, pull(undefined)); // an older server says nothing about it
  expect(getProfile(db)?.coachTips).toEqual(tips);

  const first = createWorkout(ctx);
  const item = addItem(ctx, first.id, "s");
  addSet(ctx, item.id, { weight: 62.5, repetitions: 8 });
  expect(await shown(first.id)).toEqual(tips);
  await act(async () => void completeWorkout(ctx, first.id, 60));
  expect(await shown(first.id)).toBeUndefined(); // a finished workout
  expect(await shown(createWorkout(ctx).id)).toEqual({});
});
