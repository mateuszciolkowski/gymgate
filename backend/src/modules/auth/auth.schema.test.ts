import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  mobileRegisterSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from "./auth.schema.js";

describe("auth.schema", () => {
  describe("registerSchema", () => {
    const valid = {
      body: {
        email: "user@example.com",
        password: "secret123",
        firstName: "Jan",
        lastName: "Kowalski",
      },
    };

    it("akceptuje poprawne dane (phone opcjonalny)", () => {
      expect(registerSchema.safeParse(valid).success).toBe(true);
    });

    it("akceptuje phone gdy podany", () => {
      const res = registerSchema.safeParse({
        body: { ...valid.body, phone: "+48123456789" },
      });
      expect(res.success).toBe(true);
    });

    it("odrzuca nieprawidłowy email", () => {
      const res = registerSchema.safeParse({
        body: { ...valid.body, email: "not-an-email" },
      });
      expect(res.success).toBe(false);
    });

    it("nowe hasło: min. 8 znaków, litera i cyfra (#344), te same przypadki co shared/parity/newPassword.json", () => {
      const f = JSON.parse(readFileSync(join(__dirname, "../../../../shared/parity/newPassword.json"), "utf8"));
      const messageOf = (password: string) => {
        const r = registerSchema.safeParse({ body: { ...valid.body, password } });
        return r.success ? null : r.error.issues[0]!.message;
      };
      for (const c of f.cases) expect([c.name, messageOf(c.value)]).toEqual([c.name, c.expected]);
    });

    it("to samo hasło dotyczy resetu, zmiany hasła i rejestracji mobilnej", () => {
      const weak = "abcdefgh";
      const msg = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;
      expect(msg(resetPasswordSchema.safeParse({ body: { token: "t".repeat(30), password: weak } }))).toBe("Hasło musi zawierać literę i cyfrę");
      expect(msg(changePasswordSchema.safeParse({ body: { currentPassword: "x", newPassword: "abc12" } }))).toBe("Hasło musi mieć co najmniej 8 znaków");
      expect(msg(mobileRegisterSchema.safeParse({ body: { ...valid.body, password: weak } }))).toBe("Hasło musi zawierać literę i cyfrę");
      expect(resetPasswordSchema.safeParse({ body: { token: "t".repeat(30), password: "abcdefg1" } }).success).toBe(true);
    });

    it("logowanie i usunięcie konta nadal przyjmują krótkie, istniejące hasła", () => {
      expect(loginSchema.safeParse({ body: { email: "user@example.com", password: "12345" } }).success).toBe(true);
      expect(deleteAccountSchema.safeParse({ body: { password: "x" } }).success).toBe(true);
    });

    it("odrzuca zbyt krótkie imię (<2)", () => {
      const res = registerSchema.safeParse({
        body: { ...valid.body, firstName: "J" },
      });
      expect(res.success).toBe(false);
    });

    it("nazwisko jest opcjonalne i domyślnie puste, jedna litera to błąd (#171)", () => {
      const parse = (lastName?: string) => registerSchema.safeParse({ body: { ...valid.body, lastName } });
      expect(parse().data?.body.lastName).toBe("");
      expect(parse("").data?.body.lastName).toBe("");
      expect(parse("Kowalski").data?.body.lastName).toBe("Kowalski");
      expect(parse("K").error?.issues[0]?.message).toBe("Nazwisko musi mieć minimum 2 znaki");
    });

    it("profil: nazwisko można wyczyścić", () => {
      const parse = (lastName: string) => updateProfileSchema.safeParse({ body: { lastName } }).success;
      expect([parse(""), parse("Nowak"), parse("N"), parse("x".repeat(101))]).toEqual([true, true, false, false]);
    });

    it("activePlanKey: a key up to 64 characters or null (ADR 067)", () => {
      const parse = (activePlanKey: unknown) => updateProfileSchema.safeParse({ body: { activePlanKey } }).success;
      expect([parse("f82ec937-e918-e8c4-3deb-1e2e402ead4f"), parse(null), parse(""), parse("x".repeat(65))]).toEqual([true, true, false, false]);
    });

    it("odrzuca brak wymaganych pól", () => {
      const res = registerSchema.safeParse({ body: { email: "user@example.com" } });
      expect(res.success).toBe(false);
    });
  });

  describe("loginSchema", () => {
    it("akceptuje email + niepuste hasło", () => {
      const res = loginSchema.safeParse({
        body: { email: "user@example.com", password: "x" },
      });
      expect(res.success).toBe(true);
    });

    it("odrzuca puste hasło", () => {
      const res = loginSchema.safeParse({
        body: { email: "user@example.com", password: "" },
      });
      expect(res.success).toBe(false);
    });

    it("odrzuca zły email", () => {
      const res = loginSchema.safeParse({
        body: { email: "bad", password: "x" },
      });
      expect(res.success).toBe(false);
    });
  });
});
