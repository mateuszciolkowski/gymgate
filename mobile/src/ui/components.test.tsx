import { fireEvent, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { Alert, Text } from "react-native";
import { themes } from "@/theme";
import { BackgroundTexture } from "./BackgroundTexture";
import { Button } from "./Button";
import { FormField } from "./FormField";
import { Switch, mixHex, withAlpha } from "./Switch";
import { Modal } from "./Modal";
import { confirmAlert } from "./alerts";
import { renderThemed } from "./testUtils";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success" },
}));

describe("theme shape (ADR 032)", () => {
  it("rounds the button with the theme's radius", async () => {
    await renderThemed(<Button>Zapisz</Button>, "grafit-light");
    expect(screen.getByRole("button")).toHaveStyle({ borderRadius: themes["grafit-light"].button.radius });
  });
  it("styles the button with the crazy theme's button tokens (radius, case, tracking, display font)", async () => {
    await renderThemed(<Button>Zapisz</Button>, "grafit-dark");
    const b = themes["grafit-dark"].button;
    expect(screen.getByRole("button")).toHaveStyle({ borderRadius: 10 });
    expect(screen.getByText("Zapisz")).toHaveStyle({ textTransform: "uppercase", letterSpacing: b.tracking * 14 });
    expect(screen.getByText("Zapisz")).not.toHaveStyle({ fontFamily: "DMSans_700Bold" });
  });
  it("keeps the classic button as it was (per-size radius, no case or tracking change, outline border)", async () => {
    await renderThemed(<Button size="lg">Zapisz</Button>);
    expect(screen.getByRole("button")).toHaveStyle({ borderRadius: themes.dark.radii.lg });
    expect(screen.getByText("Zapisz")).toHaveStyle({ fontFamily: "DMSans_700Bold" });
    expect(screen.getByText("Zapisz")).not.toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByRole("button")).not.toHaveStyle({ borderColor: themes.dark.colors.text });
  });
  it("draws the dot texture in a textured theme", async () => {
    await renderThemed(<BackgroundTexture />, "talerze-dark");
    expect(screen.getByTestId("background-texture")).toBeTruthy();
  });
  it("draws no texture in a classic theme", async () => {
    await renderThemed(<BackgroundTexture />);
    expect(screen.queryByTestId("background-texture")).toBeNull();
  });
});

describe("Button", () => {
  it("calls onPress", async () => {
    const onPress = jest.fn();
    await renderThemed(<Button onPress={onPress}>Zapisz</Button>);
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it("is inert while loading and shows loadingText", async () => {
    const onPress = jest.fn();
    await renderThemed(
      <Button loading loadingText="Zapisywanie..." onPress={onPress}>
        Zapisz
      </Button>,
    );
    expect(screen.getByText("Zapisywanie...")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
  });
  it("is inert when disabled", async () => {
    const onPress = jest.fn();
    await renderThemed(
      <Button disabled variant="danger" onPress={onPress}>
        Usuń
      </Button>,
    );
    await fireEvent.press(screen.getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("FormField", () => {
  it("shows hint, the optional marker, and replaces the hint with the error", async () => {
    const first = await renderThemed(
      <FormField label="Telefon" optional hint="Podpowiedź">
        <></>
      </FormField>,
    );
    expect(screen.getByText("(opcjonalnie)")).toBeOnTheScreen();
    expect(screen.getByText("Podpowiedź")).toBeOnTheScreen();
    await first.unmount();
    await renderThemed(
      <FormField label="Telefon" hint="Podpowiedź" error="Błąd">
        <></>
      </FormField>,
    );
    expect(screen.queryByText("Podpowiedź")).toBeNull();
    expect(screen.getByText("Błąd")).toBeOnTheScreen();
  });
});

describe("Switch", () => {
  it("toggles through onChange", async () => {
    const onChange = jest.fn();
    await renderThemed(<Switch checked={false} onChange={onChange} label="Publiczny" />);
    await fireEvent.press(screen.getByLabelText("Publiczny"));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(Haptics.impactAsync).toHaveBeenCalledWith("light");
  });
  it("a tap on the text toggles once, unless disabled", async () => {
    const onChange = jest.fn();
    const view = await renderThemed(<Switch checked={false} onChange={onChange} label="Publiczny" description="Opis" />);
    await fireEvent.press(screen.getByText("Opis"));
    expect(onChange.mock.calls).toEqual([[true]]);
    await view.unmount();
    await renderThemed(<Switch checked disabled onChange={onChange} label="Publiczny" description="Opis" />);
    await fireEvent.press(screen.getByText("Opis"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it("does not fire when disabled", async () => {
    const onChange = jest.fn();
    await renderThemed(<Switch checked disabled onChange={onChange} label="Publiczny" />);
    await fireEvent.press(screen.getByLabelText("Publiczny"));
    expect(onChange).not.toHaveBeenCalled();
  });
  it("resolves color-mix equivalents", () => {
    expect(withAlpha("#10B981", 0.15)).toBe("rgba(16, 185, 129, 0.15)");
    expect(mixHex("#ff0000", 0.5, "#000000")).toBe("rgb(128, 0, 0)");
  });
});

describe("alerts", () => {
  afterEach(() => jest.restoreAllMocks());
  it("confirmAlert resolves with the pressed button", async () => {
    const spy = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => {
      buttons?.[1]?.onPress?.();
    });
    await expect(confirmAlert("Na pewno?")).resolves.toBe(true);
    spy.mockImplementation((_t, _m, buttons) => {
      buttons?.[0]?.onPress?.();
    });
    await expect(confirmAlert("Na pewno?")).resolves.toBe(false);
  });
});

describe("Modal with unsaved input (#291)", () => {
  afterEach(() => jest.restoreAllMocks());
  const pressBackdrop = () => fireEvent.press(screen.getByTestId("modal-backdrop"));

  it("closes at once on a backdrop tap when nothing was typed", async () => {
    const alert = jest.spyOn(Alert, "alert");
    const onClose = jest.fn();
    await renderThemed(<Modal isOpen onClose={onClose} title="Notatki"><Text>treść</Text></Modal>);
    pressBackdrop();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
  });

  it("asks first when dirty: Zostań keeps it open, Wyjdź closes", async () => {
    let choice = 0;
    jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => buttons?.[choice]?.onPress?.());
    const onClose = jest.fn();
    await renderThemed(<Modal isOpen onClose={onClose} dirty title="Notatki"><Text>treść</Text></Modal>);
    pressBackdrop();
    await Promise.resolve();
    expect(onClose).not.toHaveBeenCalled();
    choice = 1;
    pressBackdrop();
    await Promise.resolve();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
