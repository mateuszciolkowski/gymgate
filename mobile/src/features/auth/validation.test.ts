import { validateLogin, validateRegister } from "./validation";

const valid = { firstName: "Jan", email: "jan@x.pl", password: "secret1" };

describe("validateLogin", () => {
  it("requires both fields", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({ email: "Wypełnij to pole", password: "Wypełnij to pole" });
  });
  it("checks email format and password length", () => {
    expect(validateLogin({ email: "nie-email", password: "123" })).toEqual({
      email: "Nieprawidłowy email",
      password: "Hasło musi mieć minimum 6 znaków",
    });
  });
  it("accepts valid input", () => {
    expect(validateLogin({ email: "jan@x.pl", password: "123456" })).toEqual({});
  });
});

describe("validateRegister", () => {
  it("accepts a first name, an e-mail and a password (#171)", () => {
    expect(validateRegister(valid)).toEqual({});
  });
  it("applies the server rules locally (name >= 2 chars, email, password >= 6)", () => {
    expect(validateRegister({ firstName: "J", email: "x", password: "12345" })).toEqual({
      firstName: "Imię musi mieć minimum 2 znaki",
      email: "Nieprawidłowy email",
      password: "Hasło musi mieć minimum 6 znaków",
    });
    expect(validateRegister({ ...valid, firstName: " " })).toEqual({ firstName: "Wypełnij to pole" });
  });
});
