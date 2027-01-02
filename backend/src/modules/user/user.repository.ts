import { db } from "../../config/txContext.js";
import prisma from '../../config/database.js'
import { Prisma } from '@prisma/client'

export const findUserById = (id: string) => {
  return prisma.user.findUnique({
    where: { id },
  })
}


// Exact match first, then case-insensitive: "Jan@x.pl" typed by an auto-capitalising keyboard
// must find "jan@x.pl". (Exact first, so legacy accounts that differ only by case still resolve.)
export const findUserByEmail = async (email: string) => {
  return (
    (await prisma.user.findUnique({ where: { email } })) ??
    prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, orderBy: { id: 'asc' } })
  )
}

export const findSessionInfo = (id: string) => {
  return prisma.user.findUnique({
    where: { id },
    select: { tokenVersion: true, isAdmin: true, deletionRequestedAt: true },
  })
}

export const createUser = (data: Prisma.UserCreateInput) => {
  return prisma.user.create({
    data,
  })
}

export const updateUser = (id: string, data: Prisma.UserUpdateInput) => {
  return prisma.user.update({
    where: { id },
    data,
  })
}

// The admin's log has no foreign keys: its entries stay for a year, but not the plans of a deleted account (ADR 108).
export const deleteUser = async (id: string) => {
  const [, user] = await prisma.$transaction([
    prisma.adminLog.updateMany({ where: { subjectUserId: id }, data: { details: Prisma.DbNull } }),
    prisma.user.delete({ where: { id } }),
  ])
  return user
}

// Everything the account owns, for the data export (RODO art. 15 and 20). No password hash.
export const findUserExport = (id: string) => {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      termsVersion: true,
      termsAcceptedAt: true,
      defaultGymId: true,
      activePlanKey: true,
      weeklyGoals: true,
      bodyWeights: true,
      timedExercises: true,
      hintSettings: true,
      trainingSettings: true,
      coachTips: true,
      gyms: true,
      gymMachines: { include: { photo: { select: { image: true, updatedAt: true } } } },
      gymPhotos: { select: { exerciseId: true, gymId: true, image: true, updatedAt: true } },
      exercises: true,
      workouts: { include: { share: { select: { token: true, createdAt: true } }, items: { include: { sets: true } } }, orderBy: { workoutDate: 'asc' } },
      workoutPlans: { include: { items: true } },
      favoritePlans: true,
      stats: true,
      pendingNotes: true,
      activities: { select: { action: true, client: true, details: true, at: true }, orderBy: { at: 'asc' } },
      coachNotices: { select: { coachName: true, planName: true, kind: true, version: true, changes: true, activePlanName: true, createdAt: true, seenAt: true } },
      coachSettingsNotices: { select: { coachName: true, changes: true, createdAt: true, seenAt: true } },
      coachLinks: { select: { status: true, createdAt: true, acceptedAt: true, endedAt: true, sharesWeightAndGym: true } },
      clientLinks: { select: { status: true, createdAt: true, acceptedAt: true, endedAt: true, sharesWeightAndGym: true } },
    },
  })
}

// db(): joins the caller's runInUserTx, so the read below holds the user-row lock.
export const findWeeklyGoals = async (id: string) =>
  (await db().user.findUnique({ where: { id }, select: { weeklyGoals: true } }))?.weeklyGoals ?? null;

export const updateWeeklyGoals = (id: string, weeklyGoals: Prisma.InputJsonValue) =>
  db().user.update({ where: { id }, data: { weeklyGoals } });

export const findBodyWeights = async (id: string) =>
  (await db().user.findUnique({ where: { id }, select: { bodyWeights: true } }))?.bodyWeights ?? null;

export const updateBodyWeights = (id: string, bodyWeights: Prisma.InputJsonValue) =>
  db().user.update({ where: { id }, data: { bodyWeights } });

export const findTimedExercises = async (id: string) =>
  (await db().user.findUnique({ where: { id }, select: { timedExercises: true } }))?.timedExercises ?? null;

export const updateTimedExercises = (id: string, timedExercises: Prisma.InputJsonValue) =>
  db().user.update({ where: { id }, data: { timedExercises } });

export const findHintSettings = async (id: string) =>
  (await db().user.findUnique({ where: { id }, select: { hintSettings: true } }))?.hintSettings ?? null;

export const updateHintSettings = (id: string, hintSettings: Prisma.InputJsonObject) =>
  db().user.update({ where: { id }, data: { hintSettings } });

export const findTrainingSettings = async (id: string) =>
  (await db().user.findUnique({ where: { id }, select: { trainingSettings: true } }))?.trainingSettings ?? null;

export const updateTrainingSettings = (id: string, trainingSettings: Prisma.InputJsonObject) =>
  db().user.update({ where: { id }, data: { trainingSettings } });
