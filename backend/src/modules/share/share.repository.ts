import prisma from "../../config/database.js";

export const findOwnWorkout = (workoutId: string, userId: string) =>
  prisma.workout.findFirst({ where: { id: workoutId, userId }, select: { status: true, share: { select: { token: true } } } });

/** Two taps at once end with one link: the second finds the first one's row. */
export const createShare = (workoutId: string, token: string) =>
  prisma.workoutShare.upsert({ where: { workoutId }, create: { workoutId, token }, update: {}, select: { token: true } });

export const deleteShare = (workoutId: string) => prisma.workoutShare.deleteMany({ where: { workoutId } });

/** Only what the public page may show, plus the ids needed for the records. An account marked for deletion shares nothing. */
export const findShared = (token: string) =>
  prisma.workout.findFirst({
    where: { share: { token }, status: "COMPLETED", user: { deletionRequestedAt: null } },
    select: {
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

/** The best earlier set of an exercise: by weight then reps, or by time then weight (rule of the clients' `workoutRecords`). */
export const bestBefore = (userId: string, exerciseId: string, date: Date, timed: boolean) =>
  prisma.workoutSet.findFirst({
    where: {
      warmUp: false,
      durationSeconds: timed ? { gt: 0 } : null,
      item: { exerciseId, workout: { userId, status: "COMPLETED", workoutDate: { lt: date } } },
    },
    orderBy: timed ? [{ durationSeconds: "desc" }, { weight: "desc" }] : [{ weight: "desc" }, { repetitions: "desc" }],
    select: { weight: true, repetitions: true, durationSeconds: true },
  });
