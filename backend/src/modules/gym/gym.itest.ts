import { randomUUID as uuid } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { importGyms } from "../../../scripts/gyms-import.js";
import { changesAfter, createTestUser, lastChangeSeq, prisma, resetDb, tokenFor } from "../../test/db.js";

/** Gyms (#249, ADR 018) on a real database: REST, sync and the gymId / gymName pair. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const auth = (u: User) => ({ Authorization: `Bearer ${tokenFor(u)}` });
const get = (u: User, url: string) => request(app).get(url).set(auth(u));
const post = (u: User, url: string, body: object) => request(app).post(url).set(auth(u)).send(body);
const patch = (u: User, url: string, body: object) => request(app).patch(url).set(auth(u)).send(body);
const del = (u: User, url: string) => request(app).delete(url).set(auth(u));
const op = (type: string, fields: object, at = new Date(Date.now() - 1000).toISOString()) => ({ opId: uuid(), type, at, ...fields });
const push = async (u: User, ...ops: object[]) =>
  (await post(u, "/api/sync/push", { deviceId: "d", ops })).body.data.results as Array<{ status: string; code?: string; current?: any }>;
const pull = async (u: User, cursor?: string) =>
  (await get(u, `/api/sync/pull${cursor ? `?cursor=${cursor}` : ""}`)).body.data;
const globalGym = (name = "Zdrofit Mokotów") => prisma.gym.create({ data: { name, city: "Warszawa" } });
const workoutRow = (id: string) => prisma.workout.findUniqueOrThrow({ where: { id } });

describe("gyms", () => {
  let user: User;
  let other: User;
  let admin: User;

  beforeEach(async () => {
    await resetDb();
    user = await createTestUser();
    other = await createTestUser();
    admin = await createTestUser({ isAdmin: true });
  });

  it("a gym added by hand is visible only to its author, an admin's global one to everyone", async () => {
    const own = await post(user, "/api/gyms", { name: " Piwnica ", street: "", city: "Łódź" });
    expect(own.status).toBe(201);
    expect(own.body.data).toMatchObject({ name: "Piwnica", street: null, city: "Łódź", creatorUserId: user.id });
    expect((await post(user, "/api/gyms", { name: "X", isGlobal: true })).status).toBe(403);
    expect((await post(admin, "/api/gyms", { name: "Wspólna", isGlobal: true })).body.data.creatorUserId).toBeNull();
    const names = async (u: User) => (await get(u, "/api/gyms")).body.data.map((g: { name: string }) => g.name).sort();
    expect(await names(user)).toEqual(["Piwnica", "Wspólna"]);
    expect(await names(other)).toEqual(["Wspólna"]);
    expect(await names(admin)).toEqual(["Wspólna"]);
  });

  it("only the author edits and deletes a private gym, only an admin a global one", async () => {
    const own = (await post(user, "/api/gyms", { name: "Moja" })).body.data;
    const shared = await globalGym();
    expect((await patch(other, `/api/gyms/${own.id}`, { name: "Z" })).status).toBe(404);
    expect((await del(other, `/api/gyms/${own.id}`)).status).toBe(404);
    expect((await patch(user, `/api/gyms/${shared.id}`, { name: "Z" })).status).toBe(403);
    expect((await patch(user, `/api/gyms/${own.id}`, { name: "Nowa" })).body.data.name).toBe("Nowa");
    expect((await patch(admin, `/api/gyms/${shared.id}`, { city: "Kraków" })).body.data).toMatchObject({ name: shared.name, city: "Kraków" });
    expect((await del(user, `/api/gyms/${own.id}`)).status).toBe(204);
  });

  it("a shared gym has its place on the map and its page; the page must be a web address (ADR 164)", async () => {
    const place = { latitude: 54.35, longitude: 18.65, website: "https://sila.pl" };
    const made = (await post(admin, "/api/gyms", { name: "Siła", street: "Długa 5", city: "Gdańsk", isGlobal: true, ...place })).body.data;
    expect((await get(user, "/api/gyms")).body.data.find((g: { id: string }) => g.id === made.id)).toMatchObject(place);
    expect((await patch(admin, `/api/gyms/${made.id}`, { website: "", latitude: null, longitude: null })).body.data).toMatchObject({ website: null, latitude: null, longitude: null });
    for (const website of ["javascript:alert(1)", "sila"]) expect((await patch(admin, `/api/gyms/${made.id}`, { website })).status).toBe(400);
    expect((await patch(admin, `/api/gyms/${made.id}`, { latitude: 91 })).status).toBe(400);
  });

  it("a retried create with the same id gives one gym; a foreign id is refused", async () => {
    const id = uuid();
    expect((await post(user, "/api/gyms", { id, name: "Raz" })).status).toBe(201);
    expect((await post(user, "/api/gyms", { id, name: "Raz" })).body.data.id).toBe(id);
    expect((await post(other, "/api/gyms", { id, name: "Cudza" })).status).toBe(403);
    expect(await prisma.gym.count()).toBe(1);
  });

  it("a workout stores the link and the gym's name; older clients that only send a name keep or drop the link", async () => {
    const gym = await globalGym();
    const w = (await post(user, "/api/workouts", { gymId: gym.id })).body.data;
    expect(w).toMatchObject({ gymId: gym.id, gymName: gym.name });
    const url = `/api/workouts/${w.id}`;
    await patch(user, url, { workoutNotes: "x" });
    await patch(user, url, { gymName: gym.name, workoutName: "A" }); // the edit form resends the old name
    expect(await workoutRow(w.id)).toMatchObject({ gymId: gym.id, gymName: gym.name });
    await patch(user, url, { gymName: "Inna" });
    expect(await workoutRow(w.id)).toMatchObject({ gymId: null, gymName: "Inna" });
    await patch(user, url, { gymId: gym.id });
    await patch(user, url, { gymId: null });
    expect(await workoutRow(w.id)).toMatchObject({ gymId: null, gymName: null });
  });

  it("a gym the user cannot see is never linked, but the workout is saved", async () => {
    const foreign = (await post(other, "/api/gyms", { name: "Cudza" })).body.data;
    const w = (await post(user, "/api/workouts", { gymId: foreign.id, gymName: "Wpisana" })).body.data;
    expect(w).toMatchObject({ gymId: null, gymName: "Wpisana" });
    const id = uuid();
    const startedAt = new Date(Date.now() - 60_000).toISOString();
    expect(await push(user, op("workout.create", { id, workoutDate: startedAt, startedAt, gymId: uuid(), gymName: "Usunięta" }))).toMatchObject([{ status: "applied" }]);
    expect(await workoutRow(id)).toMatchObject({ gymId: null, gymName: "Usunięta" });
    // An update with only an unseen gymId (gym deleted while offline) keeps the stored name (ADR 018).
    expect(await push(user, op("workout.update", { id, gymId: uuid() }, new Date().toISOString()))).toMatchObject([{ status: "applied" }]);
    expect(await workoutRow(id)).toMatchObject({ gymId: null, gymName: "Usunięta" });
  });

  it("the default gym is set, refused when not visible, and cleared when the gym is deleted", async () => {
    const own = (await post(user, "/api/gyms", { name: "Moja" })).body.data;
    expect((await patch(other, "/api/auth/me", { defaultGymId: own.id })).status).toBe(404);
    expect((await patch(user, "/api/auth/me", { defaultGymId: own.id })).body.data.defaultGymId).toBe(own.id);
    const w = (await post(user, "/api/workouts", { gymId: own.id })).body.data;
    const before = await lastChangeSeq();
    await del(user, `/api/gyms/${own.id}`);
    expect(await workoutRow(w.id)).toMatchObject({ gymId: null, gymName: "Moja" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).defaultGymId).toBeNull();
    const logged = (await changesAfter(before)).map((c) => `${c.entity}:${c.scopeUserId === user.id}`).sort();
    expect(logged).toEqual(["gym:true", "profile:true", "workout:true"]);
  });

  it("push: a gym created offline is used by a workout and the default in the same batch", async () => {
    const gymId = uuid();
    const id = uuid();
    const startedAt = new Date(Date.now() - 60_000).toISOString();
    const results = await push(
      user,
      op("gym.create", { id: gymId, name: "Offline", city: "Gdańsk" }),
      op("workout.create", { id, workoutDate: startedAt, startedAt, gymId, gymName: "Offline" }),
      op("profile.setDefaultGym", { id: user.id, gymId }),
      op("gym.update", { id: gymId, city: "Gdynia" }, new Date().toISOString()),
    );
    expect(results.map((r) => r.status)).toEqual(["applied", "applied", "applied", "applied"]);
    const data = await pull(user);
    expect(data.upserts.gyms).toMatchObject([{ id: gymId, name: "Offline", city: "Gdynia" }]);
    expect(data.upserts.workouts[0]).toMatchObject({ gymId, gymName: "Offline" });
    expect(data.upserts.profile.defaultGymId).toBe(gymId);
  });

  it("push: rules match REST, an older change is superseded, deleting twice succeeds", async () => {
    const shared = await globalGym();
    const own = (await post(user, "/api/gyms", { name: "Moja" })).body.data;
    const old = new Date(Date.now() - 3_600_000).toISOString();
    const [g, f, d, s, p, a, b] = await push(
      user,
      op("gym.create", { id: uuid(), name: "X", isGlobal: true }),
      op("gym.update", { id: shared.id, name: "X" }, new Date().toISOString()),
      op("gym.delete", { id: shared.id }),
      op("gym.update", { id: own.id, name: "Stara" }, old),
      op("profile.setDefaultGym", { id: user.id, gymId: uuid() }),
      op("gym.delete", { id: own.id }),
      op("gym.delete", { id: own.id }),
    );
    expect(g).toMatchObject({ status: "rejected", code: "forbidden" });
    expect(f).toMatchObject({ status: "rejected", code: "forbidden", current: { name: shared.name } });
    expect(d).toMatchObject({ status: "rejected", code: "forbidden" });
    expect(s).toMatchObject({ status: "superseded", current: { name: "Moja" } });
    expect(p).toMatchObject({ status: "rejected", code: "not_found", current: { id: user.id, defaultGymId: null } });
    expect([a!.status, b!.status]).toEqual(["applied", "applied"]);
  });

  it("incremental pull: global gyms reach everyone, private ones only their author, deletes arrive", async () => {
    const cursors = { user: (await pull(user)).cursor, other: (await pull(other)).cursor };
    const own = (await post(user, "/api/gyms", { name: "Moja" })).body.data;
    const shared = await globalGym();
    const mine = await pull(user, cursors.user);
    expect(mine.upserts.gyms.map((g: { id: string }) => g.id).sort()).toEqual([own.id, shared.id].sort());
    const theirs = await pull(other, cursors.other);
    expect(theirs.upserts.gyms.map((g: { id: string }) => g.id)).toEqual([shared.id]);
    expect(theirs.deletes).toEqual([]);
    await prisma.gym.delete({ where: { id: shared.id } });
    expect((await pull(other, theirs.cursor)).deletes).toEqual([{ entity: "gym", id: shared.id }]);
  });

  it("import: a second run changes nothing, an edited row is updated, nothing is deleted, own gyms stay", async () => {
    const row = (n: number, name: string) => ({ osmId: `node/${n}`, name, street: "Długa 1", city: "Łódź", latitude: 51.7, longitude: 19.4 });
    await post(user, "/api/gyms", { name: "Moja" });
    const rows = [row(1, "A"), row(2, "B")];
    expect(await importGyms(prisma, rows, false)).toEqual({ total: 2, added: 2, changed: 0 });
    expect(await prisma.gym.count()).toBe(1);
    await importGyms(prisma, rows, true);
    const before = await lastChangeSeq();
    expect(await importGyms(prisma, rows, true)).toEqual({ total: 2, added: 0, changed: 0 });
    expect(await importGyms(prisma, [row(1, "A2")], true)).toEqual({ total: 1, added: 0, changed: 1 });
    expect((await prisma.gym.findMany({ orderBy: { name: "asc" } })).map((g) => g.name)).toEqual(["A2", "B", "Moja"]);
    expect(await changesAfter(before)).toHaveLength(1);
  });
});

describe("deleting a shared gym (ADR 110)", () => {
  it("is refused while anybody else uses it, so their machines and photos stay", async () => {
    const admin = await createTestUser({ isAdmin: true });
    const person = await createTestUser();
    const gym = await prisma.gym.create({ data: { name: "Wspólna" } });
    const free = await prisma.gym.create({ data: { name: "Wolna" } });
    await prisma.user.update({ where: { id: person.id }, data: { defaultGymId: gym.id } });
    const del = (id: string) => request(app).delete(`/api/gyms/${id}`).set({ Authorization: `Bearer ${tokenFor(admin)}` });
    expect((await del(gym.id)).status).toBe(409);
    expect((await del(free.id)).status).toBe(204);
    expect(await prisma.gym.count({ where: { id: gym.id } })).toBe(1);
  });
});
