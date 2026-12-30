import prisma from "../../config/database.js";
import type { HistoryWorkout, RecordPlace } from "./records.js";

export const findOwnWorkout = (workoutId: string, userId: string) =>
  prisma.workout.findFirst({ where: { id: workoutId, userId }, select: { status: true, share: { select: { token: true } } } });

/** Two taps at once end with one link: the second adds nothing and reads the first one's row (an upsert failed here). */
export const createShare = async (workoutId: string, token: string) => {
  await prisma.workoutShare.createMany({ data: { workoutId, token }, skipDuplicates: true });
  return prisma.workoutShare.findUniqueOrThrow({ where: { workoutId }, select: { token: true } });
};

export const deleteShare = (workoutId: string) => prisma.workoutShare.deleteMany({ where: { workoutId } });

/** Only what the public page may show, plus the ids needed for the records. An account marked for deletion shares nothing. */
export const findShared = (token: string) =>
  prisma.workout.findFirst({
    where: { share: { token }, status: "COMPLETED", user: { deletionRequestedAt: null } },
    select: {
      id: true,
      userId: true,
      workoutDate: true,
      workoutName: true,
      durationSeconds: true,
      user: { select: { firstName: true } },
      items: {
        orderBy: [{ orderInWorkout: "asc" }, { createdAt: "asc" }],
        select: {
          exerciseId: true,
          exercise: { select: { name: true } },
          sets: { orderBy: { setNumber: "asc" }, select: { weight: true, repetitions: true, durationSeconds: true, warmUp: true } },
        },
      },
    },
  });

/** The finished workouts with these exercises and what places them on machines: the input of `workoutRecords` (ADR 162). */
export const recordHistory = async (userId: string, exerciseIds: string[]): Promise<{ workouts: HistoryWorkout[]; place: RecordPlace }> => {
  const [workouts, user, machines, gyms] = await Promise.all([
    prisma.workout.findMany({
      where: { userId, status: "COMPLETED", items: { some: { exerciseId: { in: exerciseIds } } } },
      select: {
        id: true, status: true, workoutDate: true, gymId: true,
        items: {
          where: { exerciseId: { in: exerciseIds } },
          select: {
            exerciseId: true, gymMachineId: true, usualRatio: true,
            exercise: { select: { equipment: true } },
            sets: { select: { weight: true, repetitions: true, durationSeconds: true, warmUp: true } },
          },
        },
      },
    }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { defaultGymId: true } }),
    prisma.gymMachine.findMany({ where: { userId }, select: { id: true, gymId: true } }),
    prisma.workout.groupBy({ by: ["gymId"], where: { userId, status: "COMPLETED", gymId: { not: null } }, _count: true, orderBy: { _count: { gymId: "desc" } }, take: 1 }),
  ]);
  return {
    workouts: workouts.map((w) => ({
      ...w,
      workoutDate: w.workoutDate.toISOString(),
      items: w.items.map((i) => ({ ...i, sets: i.sets.map((s) => ({ ...s, weight: Number(s.weight) })) })),
    })),
    place: { home: user.defaultGymId ?? gyms[0]?.gymId ?? null, machineGym: Object.fromEntries(machines.map((m) => [m.id, m.gymId])) },
  };
};
