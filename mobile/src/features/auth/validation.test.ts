import { validateLogin, validateRegister } from "./validation";

const valid = { firstName: "Jan", email: "jan@x.pl", password: "secret12" };

describe("validateLogin", () => {
  it("requires both fields", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({ email: "Wypełnij to pole", password: "Wypełnij to pole" });
  });
  it("checks the email format but accepts any existing password, however short (#344)", () => {
    expect(validateLogin({ email: "nie-email", password: "123" })).toEqual({ email: "Nieprawidłowy email" });
  });
  it("accepts valid input", () => {
    expect(validateLogin({ email: "jan@x.pl", password: "123456" })).toEqual({});
  });
});

describe("validateRegister", () => {
  it("accepts a first name, an e-mail and a password (#171)", () => {
    expect(validateRegister(valid)).toEqual({});
  });
  it("applies the server rules locally (name >= 2 chars, email, new password rule)", () => {
    expect(validateRegister({ firstName: "J", email: "x", password: "12345" })).toEqual({
      firstName: "Imię musi mieć minimum 2 znaki",
      email: "Nieprawidłowy email",
      password: "Hasło musi mieć co najmniej 8 znaków",
    });
    expect(validateRegister({ ...valid, password: "abcdefgh" })).toEqual({ password: "Hasło musi zawierać literę i cyfrę" });
    expect(validateRegister({ ...valid, firstName: " " })).toEqual({ firstName: "Wypełnij to pole" });
  });
});
