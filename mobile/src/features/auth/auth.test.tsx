import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { PRIVACY_URL, TERMS_URL, TERMS_VERSION } from "@/api/config";
import { ForgotPasswordScreen, FORGOT_SENT_TEXT } from "./ForgotPasswordScreen";
import { LoginScreen } from "./LoginScreen";
import { RegisterScreen } from "./RegisterScreen";
import { TERMS_REQUIRED } from "./validation";
import { renderThemed } from "@/ui/testUtils";

jest.mock("react-native-keyboard-controller", () => jest.requireActual("react-native-keyboard-controller/jest"));


describe("LoginScreen", () => {
  it("shows field errors and does not submit invalid input", async () => {
    const onSubmit = jest.fn();
    await renderThemed(<LoginScreen onSubmit={onSubmit} onSwitchToRegister={jest.fn()} onForgotPassword={jest.fn()} />);
    await fireEvent.press(screen.getByTestId("login-submit"));
    expect(screen.getAllByText("Wypełnij to pole")).toHaveLength(2);
    await fireEvent.changeText(screen.getByTestId("login-email"), "zly");
    await fireEvent.changeText(screen.getByTestId("login-password"), "123");
    await fireEvent.press(screen.getByTestId("login-submit"));
    expect(screen.getByText("Nieprawidłowy email")).toBeOnTheScreen();
    expect(screen.getByText("Hasło musi mieć minimum 6 znaków")).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("submits trimmed credentials and shows the thrown message in the banner", async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error("Nieprawidłowy email lub hasło"));
    await renderThemed(<LoginScreen onSubmit={onSubmit} onSwitchToRegister={jest.fn()} onForgotPassword={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("login-email"), " jan@x.pl ");
    await fireEvent.changeText(screen.getByTestId("login-password"), "secret1");
    await fireEvent.press(screen.getByTestId("login-submit"));
    expect(onSubmit).toHaveBeenCalledWith("jan@x.pl", "secret1");
    expect(await screen.findByText("Nieprawidłowy email lub hasło")).toBeOnTheScreen();
  });
  it("locks the form and shows 'Logowanie...' while pending", async () => {
    await renderThemed(<LoginScreen onSubmit={() => new Promise(() => undefined)} onSwitchToRegister={jest.fn()} onForgotPassword={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("login-email"), "jan@x.pl");
    await fireEvent.changeText(screen.getByTestId("login-password"), "secret1");
    await fireEvent.press(screen.getByTestId("login-submit"));
    expect(await screen.findByText("Logowanie...")).toBeOnTheScreen();
    expect(screen.getByTestId("login-email").props.editable).toBe(false);
  });
  it("switches to registration", async () => {
    const onSwitch = jest.fn();
    const onForgot = jest.fn();
    await renderThemed(<LoginScreen onSubmit={jest.fn()} onSwitchToRegister={onSwitch} onForgotPassword={onForgot} />);
    await fireEvent.press(screen.getByTestId("login-to-register"));
    expect(onSwitch).toHaveBeenCalled();
    await fireEvent.press(screen.getByText("Nie pamiętasz hasła?"));
    expect(onForgot).toHaveBeenCalled();
  });
});

describe("ForgotPasswordScreen", () => {
  it("shows the same neutral message for an existing and an unknown address (the server answers 200 for both)", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    await renderThemed(<ForgotPasswordScreen onSubmit={onSubmit} onBackToLogin={jest.fn()} />);
    for (const address of [" jan@x.pl ", "nieznany@x.pl"]) {
      await fireEvent.changeText(screen.getByTestId("forgot-email"), address);
      await fireEvent.press(screen.getByTestId("forgot-submit"));
      expect(await screen.findByText(FORGOT_SENT_TEXT)).toBeOnTheScreen();
      expect(onSubmit).toHaveBeenLastCalledWith(address.trim());
    }
    expect(FORGOT_SENT_TEXT).toMatch(/^Jeśli konto z tym adresem istnieje.*60 minut.*w przeglądarce\.$/);
  });
  it("validates the address locally and shows a failure (no network) instead of the neutral message", async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error("Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie."));
    await renderThemed(<ForgotPasswordScreen onSubmit={onSubmit} onBackToLogin={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId("forgot-email"), "zly");
    await fireEvent.press(screen.getByTestId("forgot-submit"));
    expect(screen.getByText("Nieprawidłowy email")).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("forgot-email"), "jan@x.pl");
    await fireEvent.press(screen.getByTestId("forgot-submit"));
    expect(await screen.findByText(/Brak połączenia z serwerem/)).toBeOnTheScreen();
    expect(screen.queryByText(FORGOT_SENT_TEXT)).toBeNull();
  });
});

describe("RegisterScreen", () => {
  const fill = async () => {
    await fireEvent.changeText(screen.getByTestId("register-firstName"), "Jan");
    await fireEvent.changeText(screen.getByTestId("register-lastName"), "Kowalski");
    await fireEvent.changeText(screen.getByTestId("register-email"), "jan@x.pl");
    await fireEvent.changeText(screen.getByTestId("register-password"), "secret1");
    await fireEvent.changeText(screen.getByTestId("register-confirmPassword"), "secret1");
    await fireEvent.press(screen.getByTestId("register-terms"));
  };
  it("blocks submit until the terms are accepted, then sends the terms version", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderThemed(<RegisterScreen onSubmit={onSubmit} onSwitchToLogin={jest.fn()} />);
    await fill();
    await fireEvent.press(screen.getByTestId("register-terms")); // unchecked again
    await fireEvent.press(screen.getByTestId("register-submit"));
    expect(screen.getByText(TERMS_REQUIRED)).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("register-terms-link"));
    await fireEvent.press(screen.getByTestId("register-privacy-link"));
    expect(openURL.mock.calls.map((c) => c[0])).toEqual([TERMS_URL, PRIVACY_URL]);
    expect(screen.getByTestId("register-terms").props.accessibilityState.checked).toBe(false); // a link does not tick the box
    await fireEvent.press(screen.getByTestId("register-terms"));
    expect(screen.queryByText(TERMS_REQUIRED)).toBeNull();
    await fireEvent.press(screen.getByTestId("register-submit"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ termsVersion: "1.0" })));
    expect(TERMS_VERSION).toBe("1.0");
  });
  it("shows the mismatch banner and does not submit", async () => {
    const onSubmit = jest.fn();
    await renderThemed(<RegisterScreen onSubmit={onSubmit} onSwitchToLogin={jest.fn()} />);
    await fill();
    await fireEvent.changeText(screen.getByTestId("register-confirmPassword"), "secret2");
    await fireEvent.press(screen.getByTestId("register-submit"));
    expect(screen.getByText("Hasła nie są identyczne")).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("applies the server name rules locally", async () => {
    await renderThemed(<RegisterScreen onSubmit={jest.fn()} onSwitchToLogin={jest.fn()} />);
    await fill();
    await fireEvent.changeText(screen.getByTestId("register-firstName"), "J");
    await fireEvent.press(screen.getByTestId("register-submit"));
    expect(screen.getByText("Imię musi mieć minimum 2 znaki")).toBeOnTheScreen();
  });
  it("omits an empty phone", async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    await renderThemed(<RegisterScreen onSubmit={onSubmit} onSwitchToLogin={jest.fn()} />);
    await fill();
    await fireEvent.press(screen.getByTestId("register-submit"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit).toHaveBeenCalledWith({ email: "jan@x.pl", password: "secret1", firstName: "Jan", lastName: "Kowalski", phone: undefined, termsVersion: "1.0" });
  });
  it("shows the generic message for a non-Error rejection", async () => {
    await renderThemed(<RegisterScreen onSubmit={() => Promise.reject("x")} onSwitchToLogin={jest.fn()} />);
    await fill();
    await fireEvent.press(screen.getByTestId("register-submit"));
    expect(await screen.findByText("Błąd rejestracji")).toBeOnTheScreen();
  });
});

describe("auth field accessibility (#204, #205)", () => {
  it("labels every login and register input and offers the password eye", async () => {
    await renderThemed(<LoginScreen onSubmit={jest.fn()} onSwitchToRegister={jest.fn()} onForgotPassword={jest.fn()} />);
    expect(screen.getByLabelText("Email")).toBeOnTheScreen();
    const password = screen.getByLabelText("Hasło");
    expect(password.props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Pokaż hasło" }));
    expect(screen.getByLabelText("Hasło").props.secureTextEntry).toBe(false);
    await fireEvent.press(screen.getByRole("button", { name: "Ukryj hasło" }));
    expect(screen.getByLabelText("Hasło").props.secureTextEntry).toBe(true);
  });
  it("the eye has a 44px touch box", async () => {
    await renderThemed(<LoginScreen onSubmit={jest.fn()} onSwitchToRegister={jest.fn()} onForgotPassword={jest.fn()} />);
    const eye = screen.getByRole("button", { name: "Pokaż hasło" });
    expect(eye.props.hitSlop).toBeGreaterThanOrEqual(6);
  });
  it("register labels all six fields; both password fields have an eye", async () => {
    await renderThemed(<RegisterScreen onSubmit={jest.fn()} onSwitchToLogin={jest.fn()} />);
    for (const l of ["Imię", "Nazwisko", "Email", "Telefon (opcjonalnie)", "Hasło", "Potwierdź hasło"]) {
      expect(screen.getByLabelText(l)).toBeOnTheScreen();
    }
    expect(screen.getAllByRole("button", { name: "Pokaż hasło" })).toHaveLength(2);
  });
});
