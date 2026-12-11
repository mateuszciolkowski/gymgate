// @vitest-environment jsdom
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import indexHtml from "../../../index.html?raw";
import { FormField } from "./FormField";
import { PasswordField } from "./PasswordField";
import { TextField } from "./TextField";
import { LoginScreen } from "@/features/auth/components/LoginScreen";
import { RegisterScreen } from "@/features/auth/components/RegisterScreen";
import { DraftSetRow } from "@/features/workouts/components/workout-detail/DraftSetRow";

afterEach(cleanup);

describe("form field accessibility (#204)", () => {
  it("FormField label targets the TextField and the error is announced", () => {
    render(<FormField label="Nazwa" error="Za krótka"><TextField /></FormField>);
    const input = screen.getByLabelText("Nazwa");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const error = screen.getByText("Za krótka");
    expect(input.getAttribute("aria-describedby")).toBe(error.id);
  });

  it("describes by the hint when there is no error", () => {
    render(<FormField label="Nazwa" hint="Podpowiedź"><TextField /></FormField>);
    const input = screen.getByLabelText("Nazwa");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByText("Podpowiedź").id);
  });

  it("a standalone TextField still gets an id", () => {
    render(<TextField />);
    expect(screen.getByRole("textbox").id).not.toBe("");
  });

  it("DraftSetRow labels are linked to the weight and reps inputs", () => {
    render(<DraftSetRow setNumber={1} defaultWeight="50" defaultReps="5" onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("50");
    expect((screen.getByLabelText("Powtórzenia") as HTMLInputElement).value).toBe("5");
  });

  it("login and register labels are linked to their inputs", () => {
    render(<LoginScreen onLogin={vi.fn()} onSwitchToRegister={vi.fn()} onForgotPassword={vi.fn()} />);
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Hasło")).toBeTruthy();
    cleanup();
    render(<RegisterScreen onRegister={vi.fn()} onSwitchToLogin={vi.fn()} />);
    for (const label of ["Imię", "Nazwisko", "Email", "Telefon (opcjonalnie)", "Hasło", "Potwierdź hasło"]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
  });
});

describe("auth fields (#205)", () => {
  it("login uses the same autocomplete tokens as the app", () => {
    render(<LoginScreen onLogin={vi.fn()} onSwitchToRegister={vi.fn()} onForgotPassword={vi.fn()} />);
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("autocomplete")).toBe("email");
    expect(email.getAttribute("autocapitalize")).toBe("none");
    expect(email.getAttribute("spellcheck")).toBe("false");
    const password = screen.getByLabelText("Hasło");
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    expect(password.getAttribute("autocapitalize")).toBe("none");
    expect(password.getAttribute("spellcheck")).toBe("false");
  });

  it("register sets given-name, family-name, tel and new-password; keeps the confirm field", () => {
    render(<RegisterScreen onRegister={vi.fn()} onSwitchToLogin={vi.fn()} />);
    const token = (label: string) => screen.getByLabelText(label).getAttribute("autocomplete");
    expect(token("Imię")).toBe("given-name");
    expect(token("Nazwisko")).toBe("family-name");
    expect(token("Email")).toBe("email");
    expect(token("Telefon (opcjonalnie)")).toBe("tel");
    expect(token("Hasło")).toBe("new-password");
    expect(token("Potwierdź hasło")).toBe("new-password");
  });

  it("the eye toggles password visibility and its name follows the state", () => {
    render(<LoginScreen onLogin={vi.fn()} onSwitchToRegister={vi.fn()} onForgotPassword={vi.fn()} />);
    const input = screen.getByLabelText("Hasło") as HTMLInputElement;
    expect(input.type).toBe("password");
    const show = screen.getByRole("button", { name: "Pokaż hasło" });
    expect(show.className).toContain("hit-44");
    fireEvent.click(show);
    expect(input.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Ukryj hasło" }));
    expect(input.type).toBe("password");
  });

  it("PasswordField (change password) has the eye too", () => {
    render(<PasswordField aria-label="Nowe hasło" />);
    const input = screen.getByLabelText("Nowe hasło") as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Pokaż hasło" }));
    expect(input.type).toBe("text");
  });
});

describe("zoom (#199)", () => {
  it("the viewport keeps pinch zoom enabled", () => {
    expect(indexHtml).toContain('name="viewport"');
    expect(indexHtml).not.toMatch(/maximum-scale|user-scalable/);
  });

  it("inputs are at least 16px on phones so iOS does not zoom on focus", () => {
    const indexCss = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(indexCss).toMatch(/@media \(max-width: 768px\)[\s\S]*font-size: 16px !important/);
  });
});
