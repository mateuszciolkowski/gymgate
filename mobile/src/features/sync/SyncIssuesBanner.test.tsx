import { fireEvent, screen } from "@testing-library/react-native";
import { Alert } from "react-native";
import { addItem, addSet, createWorkout, deleteExercise, getExercise, getWorkout } from "@/db/repositories";
import { outbox } from "@/db/schema";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx } from "@/db/types";
import { listOpenIssues, openIssueCount } from "@/sync";
import { markApplied, markRejected, nextBatch } from "@/sync/outbox";
import { renderThemed } from "@/ui/testUtils";
import { SyncIssuesBanner } from "./SyncIssuesBanner";

const mockWorld: { ctx: Ctx | null } = { ctx: null };
const mockResync = jest.fn(async () => undefined);
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx?.db, userId: "u1" }),
  useAction: () => (run: (ctx: Ctx | null) => unknown) => run(mockWorld.ctx),
  useSync: () => ({ engine: { resync: mockResync } }),
}));

/** A refused new workout: its exercise and set were refused as `not_found`, because the workout never reached the server. */
function refusedWorkout() {
  const { db, ctx } = setupWorld();
  mockWorld.ctx = ctx;
  seedExercise(db, "ex", "E");
  const w = createWorkout(ctx);
  addSet(ctx, addItem(ctx, w.id, "ex").id, { weight: 50, repetitions: 5 });
  const [create, ...children] = nextBatch(db);
  markRejected(db, create!.opId, { code: "stale_start", error: "Za stary", current: null }, "2026-01-01T12:00:00.000Z");
  for (const op of children) markRejected(db, op.opId, { code: "not_found", error: "nie istnieje", current: null }, "2026-01-01T12:00:00.000Z");
  return { db, workoutId: w.id };
}

/** A failed edit of one workout, and a change in another one that was deleted elsewhere. */
function rejectedWorld() {
  const { db, ctx } = setupWorld();
  mockWorld.ctx = ctx;
  seedExercise(db, "ex", "E");
  createWorkout(ctx);
  const elsewhere = createWorkout(ctx);
  addItem(ctx, elsewhere.id, "ex");
  const [create, sent, add] = nextBatch(db);
  markApplied(db, [sent!.opId]);
  markRejected(db, create!.opId, { code: "validation", error: "Zła data", current: null }, "2026-01-01T12:00:00.000Z");
  markRejected(db, add!.opId, { code: "not_found", error: "nie istnieje", current: null }, "2026-01-01T12:00:00.000Z");
  return db;
}

describe("SyncIssuesBanner", () => {
  it("lists '{akcja} {obiekt}' and the grouped deleted-elsewhere notice", async () => {
    const db = rejectedWorld();
    await renderThemed(<SyncIssuesBanner issues={listOpenIssues(db)} online onHide={jest.fn()} />);
    expect(screen.getByText("Nie udało się wysłać:")).toBeOnTheScreen();
    expect(screen.getByText("· Zapisanie treningu")).toBeOnTheScreen();
    expect(screen.getByText("· Trening został usunięty na innym urządzeniu; 1 niewysłana zmiana pominięto")).toBeOnTheScreen();
  });
  it("'Ponów' re-queues single rejections and drops the deleted-elsewhere ones; 'Zamknij' only hides", async () => {
    const db = rejectedWorld();
    const onHide = jest.fn();
    await renderThemed(<SyncIssuesBanner issues={listOpenIssues(db)} online onHide={onHide} />);
    await fireEvent.press(screen.getByTestId("issues-close"));
    expect(onHide).toHaveBeenCalled();
    expect(openIssueCount(db)).toBe(2);
    await fireEvent.press(screen.getByTestId("issues-retry"));
    expect(openIssueCount(db)).toBe(0);
    expect(nextBatch(db).map((o) => o.type)).toEqual(["workout.create"]);
    expect(db.select().from(outbox).all()).toHaveLength(1);
  });
  it("'Ponów' on a refused workout sends it again whole, in order, and deletes nothing", async () => {
    const { db, workoutId } = refusedWorkout();
    await renderThemed(<SyncIssuesBanner issues={listOpenIssues(db)} online onHide={jest.fn()} />);
    expect(screen.getByText("· Zapisanie treningu")).toBeOnTheScreen();
    expect(screen.queryByText(/usunięty na innym urządzeniu/)).toBeNull();
    await fireEvent.press(screen.getByTestId("issues-retry"));
    expect(nextBatch(db).map((o) => o.type)).toEqual(["workout.create", "item.add", "set.add"]);
    expect(openIssueCount(db)).toBe(0);
    expect(getWorkout(db, workoutId)!.items[0]!.sets).toHaveLength(1);
  });
  it("'Odrzuć zmiany' on a rejected exercise delete restores the exercise and pulls a full snapshot", async () => {
    const { db, ctx } = setupWorld({ isAdmin: true });
    mockWorld.ctx = ctx;
    seedExercise(db, "ex", "Wyciskanie");
    deleteExercise(ctx, "ex");
    const [del] = nextBatch(db);
    const at = "2026-01-01T12:00:00.000Z";
    const server = { id: "ex", name: "Wyciskanie", muscleGroups: ["CHEST"], description: null, creatorUserId: null, photos: [], createdAt: at, updatedAt: at };
    markRejected(db, del!.opId, { code: "conflict", error: "Ćwiczenie jest używane przez innych użytkowników", current: server }, at);
    const alert = jest.spyOn(Alert, "alert").mockImplementation((_t, message, buttons) => {
      expect(message).toBe("Usunięcie ćwiczenia: Ćwiczenie jest używane przez innych użytkowników");
      buttons!.find((b) => b.text === "Odrzuć zmiany")!.onPress!();
    });
    try {
      await renderThemed(<SyncIssuesBanner issues={listOpenIssues(db)} online onHide={jest.fn()} />);
      expect(screen.getByText("· Usunięcie ćwiczenia")).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("issues-details"));
      expect(getExercise(db, "ex")?.name).toBe("Wyciskanie");
      expect(mockResync).toHaveBeenCalledTimes(1);
    } finally {
      alert.mockRestore();
    }
  });
  it("'Ponów' is disabled offline", async () => {
    const db = rejectedWorld();
    await renderThemed(<SyncIssuesBanner issues={listOpenIssues(db)} online={false} onHide={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("issues-retry"));
    expect(openIssueCount(db)).toBe(2);
  });
});
