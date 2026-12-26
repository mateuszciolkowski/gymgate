import { describe, expect, it } from "vitest";
import { serverErrorText } from "./serverMessages";

describe("serverErrorText", () => {
  it("prefers the first validation detail, then the error text, in Polish", () => {
    expect(serverErrorText({ error: "Nieprawidłowe dane", details: [{ message: "Nazwa jest wymagana" }] }, "x")).toBe("Nazwa jest wymagana");
    expect(serverErrorText({ error: "Plan not found" }, "x")).toBe("Nie znaleziono planu");
    expect(serverErrorText({ error: "Plan o tej nazwie już istnieje" }, "x")).toBe("Plan o tej nazwie już istnieje");
  });

  it("falls back when the body has no text (the old code read a `message` field the API never sent)", () => {
    expect(serverErrorText({ message: "ignored" }, "Nie udało się utworzyć planu")).toBe("Nie udało się utworzyć planu");
    expect(serverErrorText(null, "Błąd")).toBe("Błąd");
  });
});
