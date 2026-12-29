import request from "supertest";
import { beforeEach, expect, it } from "vitest";
import { OLD_NAMES, renameBuiltinExercises } from "../../../scripts/rename-builtin-exercises.js";
import { createApp } from "../../app.js";
import { createTestUser, prisma, resetDb, tokenFor } from "../../test/db.js";

/** The Polish names of five built-in exercises (ADR 131) in a database that already has them. */

const PLANK = "708ca767-dbcc-44bf-b798-10d760f0fdef";
const FARMER = "750b36c9-354d-40f7-81c6-75c31a929157";
const DEAD_BUG = "2b90ac24-c32d-44f4-99b4-b8fbdc453c08";
const names = async () => Object.fromEntries((await prisma.exercise.findMany()).map((e) => [e.id, e.name]));

let user: Awaited<ReturnType<typeof createTestUser>>;

beforeEach(async () => {
  await resetDb();
  user = await createTestUser();
  await prisma.exercise.createMany({
    data: Object.entries(OLD_NAMES).map(([id, name]) => ({ id, name, muscleGroups: ["ABS" as const], creatorUserId: null })),
  });
});

it("a dry run saves nothing", async () => {
  expect(await renameBuiltinExercises(false)).toHaveLength(5);
  expect(await names()).toEqual(OLD_NAMES);
});

it("renames the five, sends the new names to the phones and does nothing the second time", async () => {
  const pull = async (cursor?: string) =>
    (await request(createApp()).get(`/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`).set({ Authorization: `Bearer ${tokenFor(user)}` })).body.data;
  const { cursor } = await pull();
  expect(await renameBuiltinExercises(true)).toHaveLength(5);
  expect((await names())[PLANK]).toBe("Deska (plank)");
  const sent = (await pull(cursor)).upserts.exercises.map((e: { name: string }) => e.name).sort();
  expect(sent).toEqual(Object.values(await names()).sort());
  expect(await renameBuiltinExercises(true)).toEqual([]);
});

it("leaves a changed name, a person's exercise and the same name under another id", async () => {
  await prisma.exercise.update({ where: { id: FARMER }, data: { name: "Marsz z hantlami" } });
  await prisma.exercise.update({ where: { id: DEAD_BUG }, data: { creatorUserId: user.id } });
  const own = await prisma.exercise.create({ data: { name: "Plank", muscleGroups: ["ABS"], creatorUserId: user.id } });
  expect(await renameBuiltinExercises(true)).toHaveLength(3);
  expect(await names()).toMatchObject({ [FARMER]: "Marsz z hantlami", [DEAD_BUG]: "Dead bug", [own.id]: "Plank" });
});
