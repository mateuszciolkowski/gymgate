import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { addItem, addSet, createWorkout } from "@/db/repositories";
import { exercises, workoutItems, workouts, workoutSets } from "@/db/schema";
import { setupWorld } from "@/db/testing";
import { DbProvider, type DbValue } from "@/providers";
import { ThemeProvider } from "@/theme";
import { useLiveActivity } from "@/features/liveActivity";
import { useWorkoutScreen } from "./queries";

// Counts the full-history statistics passes (one per getAllStats call).
const mockPasses = { n: 0 };
jest.mock("@/domain/stats", () => {
  const actual = jest.requireActual("@/domain/stats");
  return {
    ...actual,
    allExerciseStats: (...a: unknown[]) => {
      mockPasses.n++;
      return actual.allExerciseStats(...a);
    },
  };
});
jest.mock("@/features/liveActivity/activity", () => ({
  workoutActivity: { getInstances: () => [], start: jest.fn() },
  onActivityButton: () => ({ remove: () => undefined }),
}));
jest.mock("@/providers/SessionProvider", () => ({ useSession: () => ({ session: { getDb: () => null, getUserId: () => null }, state: {} }) }));
jest.mock("@/providers/SyncProvider", () => ({ useSyncRequest: () => () => undefined, useSync: () => ({ engine: null }) }));

const COMPLETED = 300;
const ITEMS = 6;
const SETS = 4;
const TAPS = 10;

function seedHistory(db: ReturnType<typeof setupWorld>["db"]) {
  const iso = (n: number) => new Date(Date.UTC(2025, 0, 1) + n * 3_600_000).toISOString();
  const ex = Array.from({ length: ITEMS }, (_, i) => `00000000-aaaa-4000-8000-${String(i).padStart(12, "0")}`);
  db.insert(exercises)
    .values(ex.map((id, i) => ({ id, name: `E${i}`, muscleGroups: ["CHEST"], description: null, creatorUserId: null, photos: [], createdAt: iso(0), updatedAt: iso(0) })))
    .run();
  db.transaction((tx) => {
    for (let w = 0; w < COMPLETED; w++) {
      const wid = `00000000-bbbb-4000-8000-${String(w).padStart(12, "0")}`;
      tx.insert(workouts)
        .values({ id: wid, userId: "u1", status: "COMPLETED", workoutDate: iso(w), durationSeconds: 3000, createdAt: iso(w), updatedAt: iso(w) } as never)
        .run();
      ex.forEach((exerciseId, i) => {
        const iid = `00000000-cccc-4000-8000-${String(w * ITEMS + i).padStart(12, "0")}`;
        tx.insert(workoutItems).values({ id: iid, workoutId: wid, exerciseId, orderInWorkout: i, createdAt: iso(w), updatedAt: iso(w) }).run();
        for (let s = 0; s < SETS; s++) {
          tx.insert(workoutSets)
            .values({ id: `00000000-dddd-4000-8000-${String((w * ITEMS + i) * SETS + s).padStart(12, "0")}`, itemId: iid, setNumber: s + 1, weight: String(40 + s * 2.5), repetitions: 8, createdAt: iso(w), updatedAt: iso(w) })
            .run();
        }
      });
    }
  });
  return ex;
}

describe("stats reads on a set tap (#192)", () => {
  it(`${COMPLETED} completed workouts x ${ITEMS} items x ${SETS} sets: no history pass per set write`, async () => {
    const { db, ctx } = setupWorld();
    const ex = seedHistory(db);
    const draft = createWorkout(ctx);
    const item = addItem(ctx, draft.id, ex[0] as string);

    const listeners = new Set<() => void>();
    const value: DbValue = { db, userId: "u1", newId: ctx.newId, subscribe: (l) => (listeners.add(l), () => listeners.delete(l)) };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ThemeProvider storage={{ getItemSync: () => null, setItemSync: () => undefined }}>
        <DbProvider value={value}>{children}</DbProvider>
      </ThemeProvider>
    );
    // The two consumers of the stats: the workout screen and the Live Activity mirror.
    await renderHook(
      () => {
        useLiveActivity();
        return useWorkoutScreen(draft.id);
      },
      { wrapper },
    );

    const realNow = performance.now.bind(performance); // fake timers also fake performance.now
    jest.useFakeTimers();
    mockPasses.n = 0;
    const t0 = realNow();
    for (let i = 0; i < TAPS; i++) {
      await act(async () => {
        addSet(ctx, item.id, { weight: 50 + i, repetitions: 5 });
        listeners.forEach((l) => l());
        jest.advanceTimersByTime(40);
      });
    }
    const perTapMs = (realNow() - t0) / TAPS;
    const passesPerTap = mockPasses.n / TAPS;
    jest.useRealTimers();
    console.log(`BENCH #192: ${perTapMs.toFixed(1)} ms per set tap, ${passesPerTap} getAllStats passes per set write`);
    expect(passesPerTap).toBe(0);
    // Seeding 7200 sets takes seconds on a busy machine; what is asserted is a count, not a time.
  }, 30_000);
});
