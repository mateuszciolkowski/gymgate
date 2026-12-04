import prisma from '../../config/database.js'
import type { Prisma } from '@prisma/client'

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
    select: { tokenVersion: true, isAdmin: true },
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

export const deleteUser = (id: string) => {
  return prisma.user.delete({
    where: { id },
  })
}
