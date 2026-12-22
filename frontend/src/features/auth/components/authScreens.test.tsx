// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TERMS_VERSION } from "@/constants";
import { ConfirmEmailScreen } from "./ConfirmEmailScreen";
import { ForgotPasswordScreen } from "./ForgotPasswordScreen";
import { LoginScreen } from "./LoginScreen";
import { RegisterScreen } from "./RegisterScreen";
import { ResetPasswordScreen } from "./ResetPasswordScreen";

const TOKEN = "t".repeat(43);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const stubFetch = (answer: () => Response) => {
  const mock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => answer());
  vi.stubGlobal("fetch", mock);
  return mock;
};

const sentBody = (mock: ReturnType<typeof stubFetch>) =>
  JSON.parse(mock.mock.calls[0][1]?.body as string);

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("ResetPasswordScreen", () => {
  const open = (query = `?token=${TOKEN}`) => {
    window.history.replaceState(null, "", `/reset-password${query}`);
    render(<ResetPasswordScreen />);
  };
  const submit = (password: string, repeat = password) => {
    type("Nowe hasło", password);
    type("Powtórz hasło", repeat);
    fireEvent.click(screen.getByRole("button", { name: "Ustaw hasło" }));
  };

  it("sets the password, shows the login link and clears the token from the URL", async () => {
    const fetchMock = stubFetch(() => json(200, { success: true, data: null }));
    open();
    submit("secret12");

    await screen.findByText(/Hasło zostało zmienione/);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/reset-password$/);
    expect(sentBody(fetchMock)).toEqual({ token: TOKEN, password: "secret12" });
    expect(screen.getByRole("link", { name: "Przejdź do logowania" }).getAttribute("href")).toBe("/");
    expect(window.location.search).toBe("");
    expect(window.location.pathname).toBe("/reset-password");
  });

  it("shows the API's error for a bad or expired link and keeps the form", async () => {
    stubFetch(() => json(400, { success: false, error: "Link jest nieprawidłowy lub wygasł" }));
    open();
    submit("secret12");

    expect((await screen.findByRole("alert")).textContent).toBe("Link jest nieprawidłowy lub wygasł");
    expect(screen.queryByText(/Hasło zostało zmienione/)).toBeNull();
  });

  it("validates the passwords before calling the API", () => {
    const fetchMock = stubFetch(() => json(200, { success: true, data: null }));
    open();

    submit("secret12", "secret21");
    expect(screen.getByRole("alert").textContent).toBe("Hasła nie są identyczne");
    submit("abc12");
    expect(screen.getByRole("alert").textContent).toBe("Hasło musi mieć co najmniej 8 znaków");
    submit("abcdefghij");
    expect(screen.getByRole("alert").textContent).toBe("Hasło musi zawierać literę i cyfrę");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows an invalid-link error and no form when the token is missing", () => {
    open("");
    expect(screen.getByRole("alert").textContent).toBe("Link jest nieprawidłowy lub wygasł");
    expect(screen.queryByRole("button", { name: "Ustaw hasło" })).toBeNull();
  });
});

describe("ConfirmEmailScreen", () => {
  const open = (query = `?token=${TOKEN}`) => {
    window.history.replaceState(null, "", `/confirm-email${query}`);
    render(<ConfirmEmailScreen />);
  };

  it("confirms on load, shows the new address and clears the token from the URL", async () => {
    const fetchMock = stubFetch(() => json(200, { success: true, data: { email: "nowy@example.com" } }));
    open();

    await screen.findByText("nowy@example.com");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/confirm-email$/);
    expect(sentBody(fetchMock)).toEqual({ token: TOKEN });
    expect(window.location.search).toBe("");
  });

  it.each([
    [400, "Link jest nieprawidłowy lub wygasł"],
    [409, "Ten adres e-mail jest już zajęty"],
  ])("shows the API's error on %i", async (status, error) => {
    stubFetch(() => json(status, { success: false, error }));
    open();

    expect((await screen.findByRole("alert")).textContent).toBe(error);
  });

  it("does not call the API without a token", () => {
    const fetchMock = stubFetch(() => json(200, { success: true, data: { email: "x@example.com" } }));
    open("");

    expect(screen.getByRole("alert").textContent).toBe("Link jest nieprawidłowy lub wygasł");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("ForgotPasswordScreen", () => {
  it("shows the same neutral message after submit", async () => {
    const fetchMock = stubFetch(() => json(200, { success: true, data: null }));
    render(<ForgotPasswordScreen onBackToLogin={() => {}} />);

    type("Email", "jan@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij link" }));

    await screen.findByText(/Jeśli konto z tym adresem istnieje/);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/forgot-password$/);
    expect(sentBody(fetchMock)).toEqual({ email: "jan@example.com" });
  });
});

describe("RegisterScreen terms checkbox", () => {
  const fill = (container: HTMLElement) => {
    const values = ["Jan", "jan@example.com", "secret12"];
    container
      .querySelectorAll("input:not([type=checkbox])")
      .forEach((input, i) => fireEvent.change(input, { target: { value: values[i] } }));
  };

  it("blocks the submit until the terms are accepted, then sends termsVersion", async () => {
    const onRegister = vi.fn(async () => {});
    const { container } = render(<RegisterScreen onRegister={onRegister} onSwitchToLogin={() => {}} />);
    fill(container);
    const form = container.querySelector("form")!;
    const checkbox = screen.getByRole("checkbox") as HTMLInputElement;
    expect(checkbox.required).toBe(true);

    // fireEvent.submit skips the browser's `required` check: the handler must block on its own.
    fireEvent.submit(form);
    expect(screen.getByText("Aby założyć konto, zaakceptuj Regulamin i Politykę prywatności")).toBeTruthy();
    expect(onRegister).not.toHaveBeenCalled();

    fireEvent.click(checkbox);
    fireEvent.submit(form);
    await waitFor(() => expect(onRegister).toHaveBeenCalledTimes(1));
    expect(onRegister).toHaveBeenCalledWith({
      email: "jan@example.com",
      password: "secret12",
      firstName: "Jan",
      termsVersion: TERMS_VERSION,
    });
    expect(TERMS_VERSION).toBe("1.0");
  });

  it("links to the terms and the privacy policy in a new tab", () => {
    render(<RegisterScreen onRegister={async () => {}} onSwitchToLogin={() => {}} />);
    const terms = screen.getByRole("link", { name: "Regulamin" });
    const privacy = screen.getByRole("link", { name: "Politykę prywatności" });
    expect(terms.getAttribute("href")).toBe("/regulamin.html");
    expect(privacy.getAttribute("href")).toBe("/polityka-prywatnosci.html");
    expect(terms.getAttribute("target")).toBe("_blank");
  });
});

describe("login and registration errors", () => {
  it("are announced to a screen reader (role alert)", async () => {
    render(<LoginScreen onLogin={vi.fn().mockRejectedValue(new Error("Nieprawidłowy email lub hasło"))} onSwitchToRegister={() => {}} onForgotPassword={() => {}} />);
    type("Email", "a@example.com");
    type("Hasło", "secret12");
    fireEvent.submit(document.querySelector("form")!);
    expect((await screen.findByRole("alert")).textContent).toBe("Nieprawidłowy email lub hasło");
  });
});

it("the login screen shows the GymGate mark", () => {
  render(<LoginScreen onLogin={async () => {}} onSwitchToRegister={() => {}} onForgotPassword={() => {}} />);
  expect(screen.getByTestId("brand-mark")).toBeTruthy();
});
