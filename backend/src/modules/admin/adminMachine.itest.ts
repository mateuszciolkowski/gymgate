import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { changesAfter, createTestExercise, createTestUser, lastChangeSeq, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Shared machines (ADR 167): the admin makes a copy, people pick it. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const call = (u: User, method: "get" | "post" | "patch" | "put" | "delete", path: string, body?: object) =>
  request(app)[method](path).set({ Authorization: `Bearer ${tokenFor(u)}` }).send(body);
const jpeg = (n: number) => Buffer.from([0xff, 0xd8, 0xff, 0xe0, n, 2, 3, 4, 5]).toString("base64");
const GONE = "5ba2223f-387d-431f-b988-bdd05bab93b4";

let admin: User;
let anna: User;
let ola: User;
let gymId: string;
let branch: string;
let machineId: string;

const addMachine = async (u: User, body: object) => (await call(u, "post", "/api/gym-machines", body)).body.data;
const share = (id = machineId, name = "Brama przy oknie") => call(admin, "post", `/api/admin/machines/${id}/share`, { name });
const ready = async (u: User, gym = gymId) => (await call(u, "get", `/api/gym-machines/shared?gymId=${gym}`)).body.data;

beforeEach(async () => {
  await resetDb();
  admin = await createTestUser({ isAdmin: true });
  anna = await createTestUser();
  ola = await createTestUser();
  gymId = (await prisma.gym.create({ data: { name: "Just GYM, Piotrkowska 1" } })).id;
  branch = (await prisma.gym.create({ data: { name: "Just GYM, Rzgowska 2" } })).id;
  machineId = (await addMachine(anna, { gymId, name: "Moja brama", station: "cable" })).id;
  await call(anna, "put", `/api/gym-machines/${machineId}/photo`, { image: jpeg(1), thumb: jpeg(2) });
});

it("only an admin gets in", async () => {
  for (const [method, path] of [
    ["get", "/api/admin/machines"], ["get", `/api/admin/machines/${machineId}/photo`], ["post", `/api/admin/machines/${machineId}/share`],
    ["get", `/api/admin/shared-machines/${GONE}/photo`], ["patch", `/api/admin/shared-machines/${GONE}`], ["put", `/api/admin/shared-machines/${GONE}/photo`], ["delete", `/api/admin/shared-machines/${GONE}`],
  ] as const) expect((await call(anna, method, path, { name: "X" })).status).toBe(403);
  expect(await prisma.sharedMachine.count()).toBe(0);
});

it("offers machines of public gyms without telling whose they are", async () => {
  const home = (await call(anna, "post", "/api/gyms", { name: "Dom" })).body.data.id;
  await addMachine(anna, { gymId: home, name: "W domu" });
  const res = await call(admin, "get", "/api/admin/machines");
  expect(res.body.data.offered).toMatchObject([{ id: machineId, name: "Moja brama", thumb: jpeg(2), itemCount: 0, gym: { id: gymId } }]);
  expect(JSON.stringify(res.body)).not.toContain(anna.id);
  expect((await call(admin, "get", `/api/admin/machines/${machineId}/photo`)).body.data.image).toBe(jpeg(1));
});

describe("a shared machine", () => {
  let sharedId: string;
  beforeEach(async () => {
    const res = await share();
    expect(res.status).toBe(200);
    sharedId = res.body.data.id;
  });

  it("is a copy: the author keeps their name, and nobody learns who added it", async () => {
    expect(await prisma.gymMachine.findUnique({ where: { id: machineId } })).toMatchObject({ name: "Moja brama", sharedId });
    const list = await ready(ola);
    expect(list).toMatchObject([{ id: sharedId, name: "Brama przy oknie", station: "cable", thumb: jpeg(2), gymId, users: 1 }]);
    expect(list[0]).not.toHaveProperty("image");
    expect((await call(admin, "get", "/api/admin/machines")).body.data).toMatchObject({ offered: [], shared: [{ id: sharedId, users: 1 }] });
    expect((await prisma.adminLog.findMany()).map((e) => [e.action, e.subjectUserId, e.details])).toEqual([["MACHINE_SHARED", anna.id, { machineName: "Brama przy oknie" }]]);
    expect((await share()).status).toBe(409);
    await prisma.user.delete({ where: { id: anna.id } });
    expect(await ready(ola)).toHaveLength(1);
  });

  it("is seen from another branch, not from other gyms", async () => {
    const other = (await prisma.gym.create({ data: { name: "Zdrofit" } })).id;
    expect(await ready(ola, branch)).toMatchObject([{ id: sharedId, gymId }]);
    expect(await ready(ola, other)).toEqual([]);
    expect((await call(ola, "get", `/api/gym-machines/shared?gymId=${GONE}`)).status).toBe(404);
  });

  it("picked: gives its photo until the user adds their own", async () => {
    const mine = await addMachine(ola, { gymId, name: "Brama przy oknie", station: "cable", sharedId });
    expect(mine).toMatchObject({ sharedId, thumb: jpeg(2) });
    const photo = async () => (await call(ola, "get", `/api/gym-machines/${mine.id}/photo`)).body.data.image;
    expect(await photo()).toBe(jpeg(1));
    await call(ola, "put", `/api/gym-machines/${mine.id}/photo`, { image: jpeg(7), thumb: jpeg(8) });
    expect(await photo()).toBe(jpeg(7));
    // Picking again never replaces the user's own photo.
    expect((await call(ola, "patch", `/api/gym-machines/${mine.id}`, { sharedId })).body.data.thumb).toBe(jpeg(8));
  });

  it("travels with the sync, and one that is gone is ignored", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const op = (type: string, body: object) => ({ opId: crypto.randomUUID(), type, at: new Date().toISOString(), ...body });
    const push = (operations: object[]) => call(ola, "post", "/api/sync/push", { deviceId: "d", ops: operations });
    const res = await push([op("gymMachine.create", { id, gymId, name: "Brama", station: "cable", sharedId })]);
    expect(res.status).toBe(200);
    const pull = await call(ola, "get", "/api/sync/pull?ordinaryMachines=1");
    expect(pull.body.data.upserts.gymMachines).toMatchObject([{ id, sharedId, thumb: jpeg(2) }]);
    expect(await addMachine(ola, { gymId, name: "Druga", sharedId: GONE })).toMatchObject({ sharedId: null, thumb: null });
  });

  it("the admin's photo and brand: for everybody without a photo of their own (ADR 168)", async () => {
    const theirs = await addMachine(ola, { gymId, name: "Brama przy oknie", station: "cable", sharedId });
    const path = `/api/admin/shared-machines/${sharedId}`;
    expect((await call(admin, "patch", path, { name: "Brama 1", brand: " Technogym " })).body.data).toMatchObject({ name: "Brama 1", brand: "Technogym" });
    expect((await call(admin, "patch", path, { name: "Brama 1" })).body.data.brand).toBe("Technogym");
    expect((await ready(ola))[0].brand).toBe("Technogym");
    const seq = await lastChangeSeq();
    expect((await call(admin, "put", `${path}/photo`, { image: jpeg(5), thumb: jpeg(6) })).body.data.thumb).toBe(jpeg(6));
    expect((await call(admin, "put", `${path}/photo`, { image: "no", thumb: jpeg(6) })).status).toBe(400);
    expect((await call(ola, "get", `/api/gym-machines/${theirs.id}/photo`)).body.data.image).toBe(jpeg(5));
    expect(await prisma.gymMachine.findUnique({ where: { id: theirs.id } })).toMatchObject({ thumb: jpeg(6) });
    expect(await prisma.gymMachine.findUnique({ where: { id: machineId } })).toMatchObject({ thumb: jpeg(2) });
    expect(await changesAfter(seq)).toContainEqual(expect.objectContaining({ scopeUserId: ola.id, entity: "gymMachine", entityId: theirs.id }));
    expect((await call(admin, "patch", path, { name: "Brama 1", brand: "" })).body.data.brand).toBeNull();
  });

  it("renamed: people keep the name they have; removed: its photo goes away from them, their machine stays", async () => {
    const mine = await addMachine(ola, { gymId, name: "Brama przy oknie", station: "cable", sharedId });
    expect((await call(admin, "patch", `/api/admin/shared-machines/${sharedId}`, { name: "Brama 1" })).body.data.name).toBe("Brama 1");
    const seq = await lastChangeSeq();
    expect((await call(admin, "delete", `/api/admin/shared-machines/${sharedId}`)).status).toBe(200);
    expect(await prisma.gymMachine.findUnique({ where: { id: mine.id } })).toMatchObject({ name: "Brama przy oknie", thumb: null, sharedId: null });
    expect((await call(ola, "get", `/api/gym-machines/${mine.id}/photo`)).body.data).toBeNull();
    // The author's own photo is theirs.
    expect(await prisma.gymMachine.findUnique({ where: { id: machineId } })).toMatchObject({ thumb: jpeg(2), sharedId: null });
    expect(await changesAfter(seq)).toContainEqual(expect.objectContaining({ scopeUserId: ola.id, entity: "gymMachine", entityId: mine.id }));
    expect(await ready(ola)).toEqual([]);
  });
});

describe("the brand (ADR 169)", () => {
  const byBrand = async (gym: string, brand: string, station = "cable") =>
    (await call(ola, "get", `/api/gym-machines/shared?${new URLSearchParams({ gymId: gym, brand, station })}`)).body.data.map((m: { name: string }) => m.name);

  it("typed by a user, it goes with the machine to the ready ones and is found from any gym", async () => {
    const zdrofit = (await prisma.gym.create({ data: { name: "Zdrofit" } })).id;
    expect((await call(anna, "patch", `/api/gym-machines/${machineId}`, { brand: " Technogym " })).body.data).toMatchObject({ name: "Moja brama", brand: "Technogym" });
    expect((await call(admin, "get", "/api/admin/machines")).body.data.offered).toMatchObject([{ brand: "Technogym" }]);
    expect((await share()).body.data.brand).toBe("Technogym");
    expect(await byBrand(zdrofit, "technogym")).toEqual(["Brama przy oknie"]);
    expect(await byBrand(zdrofit, "techno")).toEqual([]);
    expect(await byBrand(zdrofit, "%")).toEqual([]);
    expect(await byBrand(zdrofit, "Technogym", "butterfly")).toEqual([]);
    expect(await ready(ola, zdrofit)).toEqual([]);
    expect((await call(anna, "patch", `/api/gym-machines/${machineId}`, { brand: "" })).body.data.brand).toBeNull();
    expect((await call(anna, "patch", `/api/gym-machines/${machineId}`, { brand: "x".repeat(41) })).status).toBe(400);
  });

  it("a machine picked from another gym is offered for this one, with its photo, and those who have it move to the new row", async () => {
    const sharedId = (await share()).body.data.id;
    const mine = await addMachine(ola, { gymId: branch, name: "Brama u nas", station: "cable", brand: "Matrix", sharedId });
    const too = await addMachine(anna, { gymId: branch, name: "Brama", station: "cable", sharedId });
    const offered = (await call(admin, "get", "/api/admin/machines")).body.data.offered.map((m: { id: string }) => m.id);
    expect(offered.sort()).toEqual([mine.id, too.id].sort());
    expect((await call(admin, "get", `/api/admin/machines/${mine.id}/photo`)).body.data.image).toBe(jpeg(1));
    const copy = (await share(mine.id, "Brama u nas")).body.data;
    expect(copy).toMatchObject({ brand: "Matrix", thumb: jpeg(2) });
    expect((await prisma.gymMachine.findMany({ where: { gymId: branch } })).map((m) => m.sharedId)).toEqual([copy.id, copy.id]);
    expect((await prisma.gymMachine.findUnique({ where: { id: machineId } }))?.sharedId).toBe(sharedId);
    expect((await call(admin, "get", "/api/admin/machines")).body.data.offered).toEqual([]);
    expect((await share(mine.id)).status).toBe(409);
  });

  it("comes from the app through sync and back", async () => {
    const id = "0b0e6c1e-6f0e-4a57-9d0c-1f4f5a5b8c01";
    const ops = [{ opId: crypto.randomUUID(), type: "gymMachine.create", at: new Date().toISOString(), id, gymId, name: "Brama", station: "cable", brand: "Panatta" }];
    expect((await call(ola, "post", "/api/sync/push", { deviceId: "d", ops })).status).toBe(200);
    expect((await call(ola, "get", "/api/sync/pull")).body.data.upserts.gymMachines).toMatchObject([{ id, brand: "Panatta" }]);
  });
});

it("a machine that does not say what it is for is not offered", async () => {
  const old = await addMachine(anna, { gymId, name: "Stara" });
  expect((await call(admin, "get", "/api/admin/machines")).body.data.offered.map((m: { id: string }) => m.id)).toEqual([machineId]);
  expect((await share(old.id)).status).toBe(409);
});

it("a private exercise is not shown to others", async () => {
  const own = await createTestExercise(anna.id, "Moje ćwiczenie");
  const everybodys = await createTestExercise(null, "Przysiad");
  const only = await addMachine(anna, { gymId, name: "A", station: `ex:${own.id}` });
  expect((await share(only.id)).status).toBe(409);
  const both = await addMachine(anna, { gymId, name: "B", station: `ex:${own.id}`, exerciseIds: [own.id, everybodys.id] });
  await share(both.id, "B");
  expect(await ready(ola)).toMatchObject([{ station: null, exerciseIds: [everybodys.id] }]);
});
