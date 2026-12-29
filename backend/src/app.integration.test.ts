import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import type { Express } from "express";

// No database in this suite: the auth middleware's session lookup returns a live session.
vi.mock("./modules/user/user.repository.js", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  findSessionInfo: vi.fn().mockResolvedValue({ tokenVersion: 0, isAdmin: false }),
}));

const SECRET = "integration-secret";
const ALLOWED_ORIGIN = "http://localhost:5173";

let app: Express;
let tokenU1: string;

beforeAll(async () => {
  // Set env BEFORE importing app (authMiddleware reads JWT_SECRET at import time).
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = SECRET;

  const mod = await import("./app.js");
  app = mod.createApp();
  tokenU1 = jwt.sign({ userId: "u1", email: "u1@example.com" }, SECRET);
});

describe("app integration", () => {
  describe("health", () => {
    it("GET / -> 200 ok", async () => {
      const res = await request(app).get("/");
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: "ok" });
      expect(res.headers["x-powered-by"]).toBeUndefined();
    });

    it("GET /health -> 200 z timestamp", async () => {
      const res = await request(app).get("/health");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("ok");
      expect(typeof res.body.timestamp).toBe("string");
    });
  });

  describe("exercise photos (public files)", () => {
    it("are readable from a page outside the allowlist, while the API still refuses it", async () => {
      const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../uploads/exercise-photos");
      const photo = `/uploads/exercise-photos/${encodeURIComponent(fs.readdirSync(dir).find((f) => f.endsWith(".jpeg"))!)}`;
      const res = await request(app).get(photo).set("Origin", "https://preview.example.com");
      expect(res.status).toBe(200);
      expect(res.headers["access-control-allow-origin"]).toBe("*");
      // Each photo keeps its file name for good, so a browser never has to ask for it twice.
      expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
      const api = await request(app).get("/health").set("Origin", "https://preview.example.com");
      expect(api.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("come as WebP under the same address, and as JPEG where WebP is not accepted (#584)", async () => {
      const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../uploads/exercise-photos");
      const photo = `/uploads/exercise-photos/${encodeURIComponent(fs.readdirSync(dir).find((f) => f.endsWith(".jpeg"))!)}`;
      for (const accept of ["*/*", "image/avif,image/webp,image/*;q=0.8"]) {
        const res = await request(app).get(photo).set("Accept", accept);
        expect([accept, res.status, res.headers["content-type"]]).toEqual([accept, 200, "image/webp"]);
        expect(res.headers.vary).toContain("Accept");
      }
      expect((await request(app).get(photo).set("Accept", "image/jpeg")).headers["content-type"]).toBe("image/jpeg");
      expect((await request(app).get("/uploads/exercise-photos/%E0%A4%A.jpeg")).status).toBe(400);
    });

    it("every photo has a WebP copy of at most 100 kB; make one with: cwebp -q 80 -m 6 <name>.jpeg -o <name>.webp", () => {
      const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../uploads/exercise-photos");
      const files = new Set(fs.readdirSync(dir));
      expect([...files].filter((f) => f.endsWith(".jpeg") && !files.has(f.replace(/\.jpeg$/, ".webp")))).toEqual([]);
      expect([...files].filter((f) => f.endsWith(".webp") && fs.statSync(path.join(dir, f)).size > 100_000)).toEqual([]);
    });
  });

  describe("ochrona authMiddleware (401 bez tokenu)", () => {
    const protectedRoutes = [
      "/api/workouts",
      "/api/plans",
      "/api/exercises",
      "/api/users/u1",
      "/api/auth/me",
    ];

    for (const route of protectedRoutes) {
      it(`GET ${route} bez tokenu -> 401`, async () => {
        const res = await request(app).get(route);
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      });
    }

    it("GET /api/workouts ze złym tokenem -> 401", async () => {
      const res = await request(app)
        .get("/api/workouts")
        .set("Authorization", "Bearer garbage.token.value");
      expect(res.status).toBe(401);
    });
  });

  describe("ownership na /api/users/:id", () => {
    it("zalogowany user proszący o cudze id -> 403 (bez dostępu do danych)", async () => {
      const res = await request(app)
        .get("/api/users/u2")
        .set("Authorization", `Bearer ${tokenU1}`);
      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        success: false,
        error: "Brak uprawnień do danych tego użytkownika",
      });
    });
  });

  describe("walidacja (400)", () => {
    it("POST /api/auth/register z pustym body -> 400", async () => {
      const res = await request(app).post("/api/auth/register").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Nieprawidłowe dane");
    });

    it("POST /api/auth/login z błędnym emailem -> 400", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "bad", password: "x" });
      expect(res.status).toBe(400);
    });
  });

  describe("CORS", () => {
    it("dozwolony origin jest odbijany w nagłówku", async () => {
      const res = await request(app).get("/health").set("Origin", ALLOWED_ORIGIN);
      expect(res.status).toBe(200);
      expect(res.headers["access-control-allow-origin"]).toBe(ALLOWED_ORIGIN);
    });

    it("preflight OPTIONS dla dozwolonego origin -> 204", async () => {
      const res = await request(app)
        .options("/api/auth/login")
        .set("Origin", ALLOWED_ORIGIN)
        .set("Access-Control-Request-Method", "POST");
      expect([200, 204]).toContain(res.status);
      expect(res.headers["access-control-allow-origin"]).toBe(ALLOWED_ORIGIN);
    });
  });

  describe("404 / nieznane trasy", () => {
    it("nieznana trasa zwraca 404", async () => {
      const res = await request(app).get("/api/nope");
      expect(res.status).toBe(404);
    });
  });
});
