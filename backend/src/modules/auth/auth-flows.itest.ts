import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { sentMails } from "../../common/mailer.js";
import { createTestUser, prisma, resetDb, TEST_PASSWORD } from "../../test/db.js";

/** Account self-service end to end: reset, change password, change e-mail, profile, renewal, revocation. */

const app = createApp();
type User = Awaited<ReturnType<typeof createTestUser>>;
const NEW_PASSWORD = "NoweHaslo123";

const post = (path: string, body: object, token?: string) => {
  const req = request(app).post(path);
  return (token ? req.set("Authorization", `Bearer ${token}`) : req).send(body);
};
const me = (token: string) => request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
const login = async (email: string, password: string) => post("/api/auth/login", { email, password });
const mobileLogin = async (email: string, password = TEST_PASSWORD) =>
  (await post("/api/auth/mobile/login", { email, password, deviceId: "d1" })).body.data as {
    accessToken: string;
    refreshToken: string;
  };
/** Waits for the background send and returns the token from the last mailed link. */
const mailedToken = async (to: string) => {
  await new Promise((r) => setTimeout(r, 20));
  const mail = sentMails.filter((m) => m.to === to).at(-1);
  expect(mail, `mail to ${to}`).toBeDefined();
  return new URL(mail!.text.match(/https?:\/\/\S+/)![0]).searchParams.get("token")!;
};

describe("account flows", () => {
  let user: User;
  let token: string;

  beforeEach(async () => {
    await resetDb();
    sentMails.length = 0;
    user = await createTestUser();
    token = (await login(user.email, TEST_PASSWORD)).body.data.token;
  });

  describe("forgot / reset password", () => {
    it("pełny przepływ: mail, nowe hasło, stare sesje (PWA i aplikacja) wylogowane, link jednorazowy", async () => {
      const mobile = await mobileLogin(user.email);

      expect((await post("/api/auth/forgot-password", { email: user.email })).status).toBe(200);
      const resetToken = await mailedToken(user.email);
      // Only the hash is stored.
      expect(await prisma.authToken.count({ where: { tokenHash: resetToken } })).toBe(0);

      const reset = await post("/api/auth/reset-password", { token: resetToken, password: NEW_PASSWORD });
      expect(reset.status, JSON.stringify(reset.body)).toBe(200);

      expect((await login(user.email, TEST_PASSWORD)).status).toBe(401);
      expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
      expect((await me(token)).status).toBe(401);
      expect((await me(mobile.accessToken)).status).toBe(401);
      expect((await post("/api/auth/mobile/refresh", { refreshToken: mobile.refreshToken })).status).toBe(401);

      expect((await post("/api/auth/reset-password", { token: resetToken, password: "InneHaslo999" })).status).toBe(400);
    });

    it("nieznany adres: ta sama odpowiedź 200 i żadnego maila", async () => {
      const res = await post("/api/auth/forgot-password", { email: "nikt@test.local" });
      expect(res.status).toBe(200);
      await new Promise((r) => setTimeout(r, 20));
      expect(sentMails).toHaveLength(0);
    });

    it("wygasły link i zły token dają 400; nowa prośba unieważnia poprzedni link", async () => {
      await post("/api/auth/forgot-password", { email: user.email });
      const first = await mailedToken(user.email);
      await post("/api/auth/forgot-password", { email: user.email });
      const second = await mailedToken(user.email);
      expect(second).not.toBe(first);
      expect((await post("/api/auth/reset-password", { token: first, password: NEW_PASSWORD })).status).toBe(400);

      await prisma.authToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
      expect((await post("/api/auth/reset-password", { token: second, password: NEW_PASSWORD })).status).toBe(400);
      expect((await post("/api/auth/reset-password", { token: "x".repeat(43), password: NEW_PASSWORD })).status).toBe(400);
      expect((await login(user.email, TEST_PASSWORD)).status).toBe(200);
    });
  });

  describe("change password", () => {
    it("PWA: złe obecne hasło 403; po zmianie stary token nie działa, zwrócony działa", async () => {
      const wrong = await post("/api/auth/change-password", { currentPassword: "zle", newPassword: NEW_PASSWORD }, token);
      expect(wrong.status).toBe(403);

      const res = await post("/api/auth/change-password", { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD }, token);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect((await me(token)).status).toBe(401);
      expect((await me(res.body.data.token)).status).toBe(200);
      expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
    });

    it("aplikacja: własna sesja przeżywa (refreshToken w żądaniu), inne urządzenie jest wylogowane", async () => {
      const mine = await mobileLogin(user.email);
      const otherDevice = await mobileLogin(user.email);

      const res = await post(
        "/api/auth/change-password",
        { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD, refreshToken: mine.refreshToken },
        mine.accessToken,
      );
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect((await me(res.body.data.token)).status).toBe(200);
      expect((await post("/api/auth/mobile/refresh", { refreshToken: mine.refreshToken })).status).toBe(200);
      expect((await post("/api/auth/mobile/refresh", { refreshToken: otherDevice.refreshToken })).status).toBe(401);
    });
  });

  describe("change e-mail", () => {
    it("zmiana dopiero po potwierdzeniu linku z nowej skrzynki; stary adres dostaje powiadomienie", async () => {
      const newEmail = "Nowy.Adres@test.local";
      const res = await post("/api/auth/change-email", { password: TEST_PASSWORD, newEmail }, token);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect((await prisma.user.findUnique({ where: { id: user.id } }))?.email).toBe(user.email);

      const confirmToken = await mailedToken("nowy.adres@test.local");
      const confirm = await post("/api/auth/confirm-email", { token: confirmToken });
      expect(confirm.status, JSON.stringify(confirm.body)).toBe(200);
      expect((await prisma.user.findUnique({ where: { id: user.id } }))?.email).toBe("nowy.adres@test.local");

      // The session stays; login works with the new address (any letter case), not the old one.
      expect((await me(token)).status).toBe(200);
      expect((await login("NOWY.adres@test.local", TEST_PASSWORD)).status).toBe(200);
      expect((await login(user.email, TEST_PASSWORD)).status).toBe(401);
      await new Promise((r) => setTimeout(r, 20));
      expect(sentMails.some((m) => m.to === user.email)).toBe(true);
    });

    it("nowe hasło (reset i zmiana) anuluje czekającą zmianę adresu; stary adres dowiaduje się o prośbie od razu", async () => {
      const ask = (t: string, password: string) => post("/api/auth/change-email", { password, newEmail: "obcy@test.local" }, t);
      expect((await ask(token, TEST_PASSWORD)).status).toBe(200);
      const first = await mailedToken("obcy@test.local");
      expect(sentMails.filter((m) => m.to === user.email).map((m) => m.subject)).toEqual(["GymGate: prośba o zmianę adresu e-mail"]);

      await post("/api/auth/forgot-password", { email: user.email });
      expect((await post("/api/auth/reset-password", { token: await mailedToken(user.email), password: NEW_PASSWORD })).status).toBe(200);
      expect((await post("/api/auth/confirm-email", { token: first })).status).toBe(400);

      const fresh = (await login(user.email, NEW_PASSWORD)).body.data.token;
      expect((await ask(fresh, NEW_PASSWORD)).status).toBe(200);
      const second = await mailedToken("obcy@test.local");
      expect((await post("/api/auth/change-password", { currentPassword: NEW_PASSWORD, newPassword: TEST_PASSWORD }, fresh)).status).toBe(200);
      expect((await post("/api/auth/confirm-email", { token: second })).status).toBe(400);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).email).toBe(user.email);
    });

    it("złe hasło 403, zajęty adres 409, własny adres 400", async () => {
      const other = await createTestUser();
      const call = (body: object) => post("/api/auth/change-email", body, token);
      expect((await call({ password: "zle", newEmail: "a@test.local" })).status).toBe(403);
      expect((await call({ password: TEST_PASSWORD, newEmail: other.email.toUpperCase() })).status).toBe(409);
      expect((await call({ password: TEST_PASSWORD, newEmail: user.email })).status).toBe(400);
    });
  });

  it("maile: powitanie po rejestracji, powiadomienie o zmianie hasła i o usunięciu konta (tekst + HTML)", async () => {
    const wait = () => new Promise((r) => setTimeout(r, 20));
    const reg = await post("/api/auth/register", { email: "nowy@test.local", password: "Haslo123", firstName: "Ola", lastName: "Nowak", termsVersion: "1.0" });
    expect(reg.status).toBe(201);
    await wait();
    const welcome = sentMails.find((m) => m.to === "nowy@test.local");
    expect(welcome?.subject).toBe("Witaj w GymGate");
    expect(welcome?.html).toContain("Cześć Ola,");

    await post("/api/auth/change-password", { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD }, token);
    await wait();
    expect(sentMails.filter((m) => m.to === user.email).map((m) => m.subject)).toContain("GymGate: hasło zostało zmienione");

    const fresh = (await login(user.email, NEW_PASSWORD)).body.data.token;
    const del = await request(app).delete("/api/auth/account").set("Authorization", `Bearer ${fresh}`).send({ password: NEW_PASSWORD });
    expect(del.status, JSON.stringify(del.body)).toBeLessThan(300);
    await wait();
    const bye = sentMails.filter((m) => m.to === user.email).at(-1);
    expect(bye?.subject).toBe("GymGate: konto zostało usunięte");
    expect(bye?.html).toContain("Konto zostało usunięte");
  });

  it("e-mail: rejestracja zapisuje małymi literami, duplikat różniący się wielkością liter to 409", async () => {
    const body = { email: "Jan.Kowalski@Test.Local", password: "Haslo123", firstName: "Jan", lastName: "Kowalski", termsVersion: "1.0" };
    const res = await post("/api/auth/register", body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.data.user.email).toBe("jan.kowalski@test.local");
    expect(res.body.data.user.termsVersion).toBe("1.0");
    expect(res.body.data.user.termsAcceptedAt).toBeTruthy();
    expect((await post("/api/auth/register", { ...body, email: "jan.kowalski@test.local" })).status).toBe(409);
    expect((await login(" JAN.KOWALSKI@test.local ", "Haslo123")).status).toBe(200);
  });

  it("rejestracja bez nazwiska i telefonu: nazwisko to pusty tekst, da się je dodać i usunąć w profilu (#171)", async () => {
    for (const [path, mail] of [["/api/auth/register", "krotka@test.local"], ["/api/auth/mobile/register", "krotka2@test.local"]] as const) {
      const res = await post(path, { email: mail, password: "Haslo123", firstName: "Ola", termsVersion: "1.0" });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      expect(res.body.data.user).toMatchObject({ firstName: "Ola", lastName: "", phone: null });
    }
    const auth = (await login("krotka@test.local", "Haslo123")).body.data.token;
    for (const lastName of ["Nowak", ""]) {
      const res = await request(app).patch("/api/auth/me").set("Authorization", `Bearer ${auth}`).send({ lastName });
      expect(res.body.data.lastName).toBe(lastName);
    }
  });

  it("PATCH /api/auth/me zmienia profil i nie przyjmuje innych pól", async () => {
    const res = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: "Nowe", phone: "", isAdmin: true, email: "x@test.local" });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toMatchObject({ firstName: "Nowe", lastName: user.lastName, phone: null, isAdmin: false, email: user.email });
    expect(res.body.data.password).toBeUndefined();
  });

  it("GET /api/auth/export zwraca dane konta bez hasła i bez cudzych danych", async () => {
    const other = await createTestUser();
    await prisma.workout.create({ data: { userId: user.id, workoutName: "Mój" } });
    await prisma.workout.create({ data: { userId: other.id, workoutName: "Cudzy" } });
    const res = await request(app).get("/api/auth/export").set("Authorization", `Bearer ${token}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.email).toBe(user.email);
    expect(res.body.data.workouts.map((w: { workoutName: string }) => w.workoutName)).toEqual(["Mój"]);
    expect(JSON.stringify(res.body)).not.toMatch(/password|\$2[aby]\$/);
  });

  it("POST /api/auth/renew wydaje nowy działający token", async () => {
    const res = await post("/api/auth/renew", {}, token);
    expect(res.status).toBe(200);
    expect((await me(res.body.data.token)).status).toBe(200);
  });

  it("usunięte konto: token daje 401 (nie 404), więc klient się wylogowuje", async () => {
    await prisma.user.delete({ where: { id: user.id } });
    expect((await me(token)).status).toBe(401);
  });

  it("odświeżanie: ponowne użycie starego tokenu po utracie odpowiedzi unieważnia nieużytego następcę", async () => {
    const session = await mobileLogin(user.email);
    const a = (await post("/api/auth/mobile/refresh", { refreshToken: session.refreshToken })).body.data;
    const b = (await post("/api/auth/mobile/refresh", { refreshToken: session.refreshToken })).body.data;
    expect((await post("/api/auth/mobile/refresh", { refreshToken: a.refreshToken })).status).toBe(401);
    expect((await post("/api/auth/mobile/refresh", { refreshToken: b.refreshToken })).status).toBe(200);
  });
});
