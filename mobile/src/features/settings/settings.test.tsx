import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, Dimensions, Linking, StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CUSTOM_ACCENTS, CUSTOM_THEME_STORAGE_KEY, customThemeColors, hexToHsv, hsvToHex, parseCustomTheme } from "@/domain/customTheme";
import { HttpError, NetworkError, ReauthRequiredError } from "@/api/errors";
import { PendingChangesError } from "@/session";
import { ThemeProvider, useTheme } from "@/theme";
import { renderThemed } from "@/ui/testUtils";
import { MuscleMapToggle } from "@/ui";
import { seedExercise, setupWorld } from "@/db/testing";
import { addItem, addSet, completeWorkout, createWorkout } from "@/db/repositories";
import { shareWorkoutsCsv, DELETE_FAILED, DELETE_OFFLINE, DELETE_REAUTH, REFRESH_FAILED, REFRESH_OK, deleteAccountError, refreshCache, refreshConfirmText } from "./settingsActions";
import { emailChangeSentText, PASSWORD_CHANGED_TEXT, PROFILE_SAVED_TEXT } from "./AccountModals";
import { loadBodyGender, loadRestEnabled, loadRestSeconds, loadWeightTracking, setProgressionStore } from "./progressionStore";
import { subscribeToast } from "@/ui/toast";
import { ACCOUNT_OFFLINE, SettingsScreen, versionText } from "./SettingsScreen";
import { TrainingSettingsScreen } from "./TrainingSettingsScreen";
import { CALM_THEMES, CRAZY_THEMES, THEME_OPTIONS } from "./themeOptions";

const mockSession = {
  state: { status: "active", user: { id: "u1", firstName: "Jan", lastName: "Kowalski", email: "jan@x.pl" } },
  logout: jest.fn(),
  session: { deleteAccount: jest.fn(), updateProfile: jest.fn(), changePassword: jest.fn(), changeEmail: jest.fn(), api: { get: jest.fn(async () => ({ data: { coach: null, isCoach: false, notices: [] } })) } },
};
const mockSync = { engine: null as unknown, state: { pending: 0 }, offline: false };
jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null })); // native map
jest.mock("@/providers", () => ({ useSession: () => mockSession, useSync: () => mockSync, useDb: () => ({ db: null }), useAction: () => jest.fn(), useDbQuery: () => null }));
const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const engine = (status: string, lastError: string | null = null) => ({ resync: jest.fn().mockResolvedValue(undefined), getState: () => ({ status, lastError }) });

describe("refreshCache", () => {
  it("reports success only when the cycle ended idle without error", async () => {
    const ok = engine("idle");
    expect(await refreshCache(ok as never)).toBe(REFRESH_OK);
    expect(ok.resync).toHaveBeenCalled();
  });
  it("reports failure offline, on errors and without an engine (nothing is wiped by the failed attempt)", async () => {
    expect(await refreshCache(engine("offline", "x") as never)).toBe(REFRESH_FAILED);
    expect(await refreshCache(engine("paused", "Re-login required") as never)).toBe(REFRESH_FAILED);
    expect(await refreshCache(null)).toBe(REFRESH_FAILED);
  });
  it("tells about unsent changes in the confirmation", async () => {
    expect(refreshConfirmText(0)).not.toMatch(/Niewysłane/);
    expect(refreshConfirmText(3)).toMatch(/Niewysłane zmiany \(3\) zostaną najpierw wysłane/);
  });
});

describe("deleteAccountError", () => {
  it("maps offline, wrong password, expired session and the rest", async () => {
    expect(deleteAccountError(new NetworkError("x"))).toBe(DELETE_OFFLINE);
    expect(deleteAccountError(new HttpError(403, "Nieprawidłowe hasło", {}))).toBe("Nieprawidłowe hasło");
    expect(deleteAccountError(new HttpError(403, "HTTP 403", {}))).toBe("Nieprawidłowe hasło");
    expect(deleteAccountError(new ReauthRequiredError())).toBe(DELETE_REAUTH);
    expect(deleteAccountError(new HttpError(500, "HTTP 500", {}))).toBe(DELETE_FAILED);
  });
});

function ThemeProbe() {
  const { themeName } = useTheme();
  return <Text>{themeName}</Text>;
}

describe("SettingsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSync.engine = null;
    mockSync.state = { pending: 0 };
  });

  it("shows header, profile card, rows and version footer", async () => {
    await renderThemed(<SettingsScreen />);
    expect(screen.getByText("Ustawienia")).toBeOnTheScreen();
    expect(screen.getByText("JK")).toBeOnTheScreen();
    expect(screen.getByText("Jan Kowalski")).toBeOnTheScreen();
    expect(screen.getByText("jan@x.pl")).toBeOnTheScreen();
    expect(screen.getByText("Aktualny: Szmaragd")).toBeOnTheScreen();
    expect(screen.getByText("Wyloguj się")).toBeOnTheScreen();
    expect(screen.getByText(/^GymGate v\d+\.\d+\.\d+$/)).toBeOnTheScreen();
  });

  it("groups preferences, the account, the user's data and the app (ADR 054)", async () => {
    await renderThemed(<SettingsScreen />);
    expect(screen.getAllByRole("header").map((h) => h.props.children)).toEqual(["Ustawienia", "Preferencje", "Konto", "Twoje dane", "Aplikacja"]);
    expect(screen.queryByTestId("settings-weight")).toBeNull();
  });

  it("shows the version under „Aplikacja” and the local refresh under „Twoje dane”, without an update check", async () => {
    await renderThemed(<SettingsScreen />);
    expect(screen.getByRole("header", { name: "Aplikacja" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Twoje dane" })).toBeOnTheScreen();
    expect(screen.getByTestId("settings-version")).toHaveTextContent(/Wersja aplikacji\s*Wersja \d+\.\d+\.\d+/);
    expect(screen.getByTestId("settings-refresh")).toHaveTextContent(/Odśwież dane lokalne/);
    expect(screen.queryByText("Sprawdź aktualizację")).toBeNull();
    expect(versionText()).toMatch(/^Wersja \d+\.\d+\.\d+( \(build \S+\))?$/);
  });

  it("groups the training preferences under one Trening row that opens its screen", async () => {
    await renderThemed(<SettingsScreen />);
    expect(screen.queryByTestId("settings-suggestions")).toBeNull();
    expect(screen.queryByTestId("settings-weekly-goal")).toBeNull();
    expect(screen.queryByTestId("settings-weight-step")).toBeNull();
    await fireEvent.press(screen.getByTestId("settings-training"));
    expect(mockRouter.push).toHaveBeenCalledWith("/training-settings");
  });


  it("rest timer (#339): off by default, switching on shows the length (90 s) and it is chosen from 60/90/120/180 and kept, switching off hides the row", async () => {
    const data = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      await renderThemed(<TrainingSettingsScreen />);
      expect(screen.getByTestId("settings-rest-timer").props.accessibilityState.checked).toBe(false);
      expect(screen.queryByTestId("settings-rest-seconds")).toBeNull();
      await fireEvent.press(screen.getByTestId("settings-rest-timer"));
      expect(loadRestEnabled()).toBe(true);
      expect(screen.getByText("90 s, w trakcie zmienisz o ±15 s")).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("settings-rest-seconds"));
      await fireEvent.press(screen.getByTestId("rest-seconds-180"));
      expect(loadRestSeconds()).toBe(180);
      expect(screen.getByText("180 s, w trakcie zmienisz o ±15 s")).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("settings-rest-timer"));
      expect(loadRestEnabled()).toBe(false);
      expect(screen.queryByTestId("settings-rest-seconds")).toBeNull();
    } finally {
      setProgressionStore(null);
    }
  });

  it("Śledzenie wagi is off by default; on, it is remembered and the Dziennik wagi row opens the weight screen (ADR 053)", async () => {
    const data = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      await renderThemed(<TrainingSettingsScreen />);
      expect(screen.getByTestId("settings-weight-tracking").props.accessibilityState.checked).toBe(false);
      expect(screen.queryByTestId("settings-weight")).toBeNull();
      await fireEvent.press(screen.getByTestId("settings-weight-tracking"));
      expect(loadWeightTracking(false)).toBe(true);
      await fireEvent.press(screen.getByTestId("settings-weight"));
      expect(mockRouter.push).toHaveBeenCalledWith("/weight");
    } finally {
      setProgressionStore(null);
    }
  });

  it("the Trening screen groups its settings in sections (ADR 054); Wróć goes back", async () => {
    await renderThemed(<TrainingSettingsScreen />);
    expect(screen.getAllByRole("header").map((h) => h.props.children)).toEqual(["Trening", "Podpowiedzi", "Przerwa", "Cel i waga", "Jednostki", "Domyślne"]);
    expect(screen.getByTestId("settings-suggestions")).toBeOnTheScreen();
    expect(screen.getByTestId("settings-weekly-goal")).toBeOnTheScreen();
    expect(screen.getByTestId("settings-weight-step")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Wróć"));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("suggestions switch is off by default and hides the settings row; switching on shows it and persists (#138)", async () => {
    const data = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      await renderThemed(<TrainingSettingsScreen />);
      expect(screen.getByTestId("settings-suggestions").props.accessibilityState.checked).toBe(false);
      expect(screen.queryByTestId("settings-progression")).toBeNull();
      await fireEvent.press(screen.getByTestId("settings-suggestions"));
      expect(screen.getByTestId("settings-progression")).toBeOnTheScreen();
      expect(JSON.parse(data.get("progression") as string).enabled).toBe(true);
    } finally {
      setProgressionStore(null);
    }
  });

  it("'Sugestie korzystają z wagi' shows with suggestions on, is on by default and saves useBodyWeight (ADR 039)", async () => {
    const data = new Map<string, string>([["progression", JSON.stringify({ enabled: true })], ["gymgate-weight-button", "1"]]);
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      await renderThemed(<TrainingSettingsScreen />);
      expect(screen.getByText(/do ciężaru wlicza się Twoja waga/)).toBeOnTheScreen();
      expect(screen.getByTestId("settings-suggestions-body-weight").props.accessibilityState.checked).toBe(true);
      await fireEvent.press(screen.getByTestId("settings-suggestions-body-weight"));
      expect(screen.getByText(/liczy się tylko dodany ciężar/)).toBeOnTheScreen();
      const saved = JSON.parse(data.get("progression") as string);
      expect(saved).toEqual(expect.objectContaining({ enabled: true, useBodyWeight: false }));
      await fireEvent.press(screen.getByTestId("settings-suggestions"));
      expect(screen.queryByTestId("settings-suggestions-body-weight")).toBeNull();
    } finally {
      setProgressionStore(null);
    }
  });

  it("body drawing defaults to male; picking Kobieta saves it and the muscle map draws a woman (#147)", async () => {
    const data = new Map<string, string>();
    setProgressionStore({ getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) });
    try {
      await renderThemed(<TrainingSettingsScreen />);
      expect(screen.getByText("Mapa partii mięśni: mężczyzna")).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId("settings-body-gender"));
      await fireEvent.press(screen.getByTestId("body-gender-female"));
      expect(screen.getByText("Mapa partii mięśni: kobieta")).toBeOnTheScreen();
      expect(data.get("gymgate-body-gender")).toBe("female");

      await renderThemed(<MuscleMapToggle load={{ groups: [{ value: "CHEST", label: "Klatka piersiowa", sets: 3 }], parts: { chest: 3 } }} gender={loadBodyGender()} />);
      expect(screen.queryByTestId("muscle-map")).toBeNull();
      await fireEvent.press(screen.getByTestId("muscle-map-toggle"));
      expect(screen.getByTestId("muscle-map")).toBeOnTheScreen();
      expect(screen.getByLabelText("female-body-front", { includeHiddenElements: true })).toBeTruthy();
    } finally {
      setProgressionStore(null);
    }
  });

  it("lists 4 dark and 3 light themes in two sections and marks the active one", async () => {
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-theme"));
    expect(screen.getByText("Wybierz motyw")).toBeOnTheScreen();
    expect(THEME_OPTIONS.filter((o) => o.isDark)).toHaveLength(4);
    expect(THEME_OPTIONS.filter((o) => !o.isDark)).toHaveLength(3);
    for (const t of THEME_OPTIONS) expect(screen.getByTestId(`theme-option-${t.id}`)).toBeOnTheScreen();
    expect(screen.getAllByTestId("theme-active")).toHaveLength(1);
    expect(screen.getByTestId("theme-option-dark").props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  });

  it("shows the 4 crazy themes below the classic ones; the switch picks a variant, the card picks and closes", async () => {
    await renderThemed(
      <>
        <ThemeProbe />
        <SettingsScreen />
      </>,
    );
    await fireEvent.press(screen.getByTestId("settings-theme"));
    expect(screen.getByText("Crazy themes")).toBeOnTheScreen();
    expect(CRAZY_THEMES.map((o) => o.label)).toEqual(["Grafit", "Bursztyn", "Granat", "Talerze"]);
    for (const o of CRAZY_THEMES) expect(screen.getByTestId(`crazy-theme-${o.base}`)).toBeOnTheScreen();
    // Every preview (Własny, 4 calm, 7 classic, 4 crazy) shows its theme's four nav icons.
    const rows = screen.getAllByTestId("theme-preview-icons");
    expect(rows).toHaveLength(1 + THEME_OPTIONS.length + CALM_THEMES.length + CRAZY_THEMES.length);
    for (const row of rows) expect(row.children).toHaveLength(4);
    // The switch applies its variant at once and keeps the sheet open.
    await fireEvent.press(screen.getByTestId("crazy-theme-granat-light"));
    expect(screen.getByText("granat-light")).toBeOnTheScreen();
    expect(screen.getByTestId("theme-sheet")).toBeOnTheScreen();
    expect(screen.getAllByTestId("theme-active")).toHaveLength(1);
    // The card picks the variant on its switch (Talerze starts dark) and closes.
    await fireEvent.press(screen.getByTestId("crazy-theme-pick-talerze"));
    expect(screen.getByText("talerze-dark")).toBeOnTheScreen();
    expect(screen.getByText("Aktualny: Talerze")).toBeOnTheScreen();
    expect(screen.queryByTestId("theme-sheet")).toBeNull();
  });

  function BgProbe() {
    const { theme } = useTheme();
    return <Text testID="bg">{theme.colors.bg}</Text>;
  }
  async function openWithStorage(top = 0) {
    const data: Record<string, string> = {};
    const storage = { getItemSync: (k: string) => data[k] ?? null, setItemSync: (k: string, v: string) => void (data[k] = v) };
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top, left: 0, right: 0, bottom: 0 } }}>
        <ThemeProvider storage={storage}>
          <ThemeProbe />
          <BgProbe />
          <SettingsScreen />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    await fireEvent.press(screen.getByTestId("settings-theme"));
    return { stored: () => parseCustomTheme(data[CUSTOM_THEME_STORAGE_KEY] ?? null), data };
  }

  it("puts the Własny card first, above Spokojne, Ciemne, Jasne and Crazy themes", async () => {
    await openWithStorage();
    const texts = screen.getAllByText(/^(Własny|Spokojne|Ciemne|Jasne|Crazy themes)$/).map((n) => n.props.children);
    expect(texts).toEqual(["Własny", "Spokojne", "Ciemne", "Jasne", "Crazy themes"]);
  });

  it("a calm theme's switch stores its light variant (ADR 082)", async () => {
    const { data } = await openWithStorage();
    await fireEvent.press(screen.getByTestId("calm-theme-las-light"));
    expect(data.theme).toBe("las-light");
  });

  it("keeps the sheet inside the screen: max height is the window minus the top inset and a gap", async () => {
    await openWithStorage(47);
    const style = StyleSheet.flatten(screen.getByTestId("theme-sheet").props.style);
    expect(style.maxHeight).toBe(Dimensions.get("window").height - 47 - 16);
    expect(style.flexShrink).toBe(1);
  });

  it("the hex field applies a valid colour and ignores an invalid one", async () => {
    const { stored, data } = await openWithStorage();
    const field = screen.getByLabelText("Kod koloru");
    await fireEvent.changeText(field, "#12ab");
    await fireEvent.changeText(field, "#12abzz");
    expect(data[CUSTOM_THEME_STORAGE_KEY]).toBeUndefined();
    await fireEvent.changeText(field, "12ab9f");
    expect(stored().accent).toBe("#12AB9F");
    expect(data.theme).toBe("custom");
  });

  it("a tap on the hue strip or the palette stores the colour computed with hsvToHex", async () => {
    const { stored } = await openWithStorage();
    const tap = async (label: string, w: number, h: number, x: number, y: number) => {
      const area = screen.getByLabelText(label);
      await fireEvent(area, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: w, height: h } } });
      const nativeEvent = { pageX: 100 + x, pageY: 200 + y, locationX: x, locationY: y };
      await fireEvent(area, "responderGrant", { nativeEvent });
      await fireEvent(area, "responderRelease", { nativeEvent });
    };
    const start = hexToHsv(stored().accent);
    await tap("Odcień", 300, 28, 150, 14);
    expect(stored().accent).toBe(hsvToHex(180, start.s, start.v));
    await tap("Paleta kolorów", 300, 160, 75, 40);
    expect(stored().accent).toBe(hsvToHex(180, 0.25, 0.75));
    expect(screen.getByTestId("theme-sheet")).toBeOnTheScreen();
  });

  it("shows the Własny card; the editor saves its settings and applies the custom theme (ADR 033)", async () => {
    const { data } = await openWithStorage();
    expect(screen.getByText("Własny")).toBeOnTheScreen();
    expect(screen.getByTestId("custom-theme")).toBeOnTheScreen();
    expect(screen.getAllByRole("radio")).toHaveLength(CUSTOM_ACCENTS.length);

    // A swatch selects the custom theme and saves the settings; the sheet stays open.
    await fireEvent.press(screen.getByLabelText("Fiolet"));
    expect(screen.getByText("custom")).toBeOnTheScreen();
    expect(parseCustomTheme(data[CUSTOM_THEME_STORAGE_KEY])).toEqual({ mode: "dark", accent: "#8B5CF6", tinted: true });
    expect(data.theme).toBe("custom");
    expect(screen.getByLabelText("Fiolet").props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(screen.getByTestId("bg").props.children).toBe(customThemeColors(parseCustomTheme(data[CUSTOM_THEME_STORAGE_KEY])).bg);

    await fireEvent.press(screen.getByTestId("custom-theme-light"));
    expect(parseCustomTheme(data[CUSTOM_THEME_STORAGE_KEY]).mode).toBe("light");
    await fireEvent.press(screen.getByTestId("custom-theme-tinted"));
    expect(parseCustomTheme(data[CUSTOM_THEME_STORAGE_KEY])).toEqual({ mode: "light", accent: "#8B5CF6", tinted: false });
    expect(screen.getByTestId("bg").props.children).toBe(customThemeColors({ mode: "light", accent: "#8B5CF6", tinted: false }).bg);
    expect(screen.getByTestId("theme-sheet")).toBeOnTheScreen();

    // The preview applies and closes; the settings row names the theme.
    await fireEvent.press(screen.getByTestId("custom-theme-pick"));
    expect(screen.queryByTestId("theme-sheet")).toBeNull();
    expect(screen.getByText("Aktualny: Własny")).toBeOnTheScreen();
  });

  it("applies the picked theme at once and closes the sheet", async () => {
    await renderThemed(
      <>
        <ThemeProbe />
        <SettingsScreen />
      </>,
    );
    await fireEvent.press(screen.getByTestId("settings-theme"));
    await fireEvent.press(screen.getByTestId("theme-option-blossom"));
    expect(screen.getByText("blossom")).toBeOnTheScreen();
    expect(screen.getByText("Aktualny: Róż")).toBeOnTheScreen();
    expect(screen.queryByTestId("theme-sheet")).toBeNull();
  });

  it("asks before refreshing the cache and reports the result", async () => {
    const e = engine("idle");
    mockSync.engine = e;
    mockSync.state = { pending: 2 };
    const alert = jest.spyOn(Alert, "alert").mockImplementation((_t, msg, buttons) => {
      if (buttons && buttons.length > 1) buttons[1]?.onPress?.();
    });
    const toast = jest.fn();
    const unsubscribe = subscribeToast(toast);
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-refresh"));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ message: REFRESH_OK, action: undefined }));
    unsubscribe();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0]?.[1]).toMatch(/Niewysłane zmiany \(2\)/);
    expect(e.resync).toHaveBeenCalledTimes(1);
  });

  it("a failed refresh offers „Ponów”, which runs it again without asking (#208)", async () => {
    const e = engine("offline", "x");
    mockSync.engine = e;
    mockSync.state = { pending: 0 };
    const alert = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => buttons?.[1]?.onPress?.());
    const toast = jest.fn();
    const unsubscribe = subscribeToast(toast);
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-refresh"));
    await waitFor(() => expect(toast).toHaveBeenCalledWith({ message: REFRESH_FAILED, action: expect.objectContaining({ label: "Ponów" }) }));
    await toast.mock.calls[0]?.[0].action.onPress();
    await waitFor(() => expect(e.resync).toHaveBeenCalledTimes(2));
    unsubscribe();
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the refresh confirmation is cancelled", async () => {
    const e = engine("idle");
    mockSync.engine = e;
    jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => buttons?.[0]?.onPress?.());
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-refresh"));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(e.resync).not.toHaveBeenCalled();
  });

  it("logs out through the pending-changes prompt", async () => {
    mockSession.logout.mockRejectedValueOnce(new PendingChangesError(2)).mockResolvedValueOnce(undefined);
    jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => buttons?.[1]?.onPress?.());
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-logout"));
    await waitFor(() => expect(mockSession.logout).toHaveBeenLastCalledWith({ pendingChanges: "keep" }));
  });

  it("deletes the account with the password; wrong password keeps the dialog open", async () => {
    mockSession.session.deleteAccount.mockRejectedValueOnce(new HttpError(403, "Nieprawidłowe hasło", {})).mockResolvedValueOnce(undefined);
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-delete"));
    await fireEvent.changeText(screen.getByTestId("delete-password"), "zle");
    await fireEvent.press(screen.getByTestId("delete-confirm"));
    expect(await screen.findByText("Nieprawidłowe hasło")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("delete-password"), "Test1234!");
    await fireEvent.press(screen.getByTestId("delete-confirm"));
    await waitFor(() => expect(screen.queryByTestId("delete-password")).toBeNull());
    expect(mockSession.session.deleteAccount).toHaveBeenLastCalledWith("Test1234!");
  });

  it("shows a clear message when deleting offline", async () => {
    mockSession.session.deleteAccount.mockRejectedValueOnce(new NetworkError("x"));
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-delete"));
    await fireEvent.changeText(screen.getByTestId("delete-password"), "abc");
    await fireEvent.press(screen.getByTestId("delete-confirm"));
    expect(await screen.findByText(DELETE_OFFLINE)).toBeOnTheScreen();
  });
});

describe("SettingsScreen account self-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSync.offline = false;
  });

  it("edits the profile: local rules first, then trimmed values and an empty phone as null", async () => {
    mockSession.session.updateProfile.mockResolvedValue(undefined);
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-profile"));
    expect(screen.getByTestId("profile-firstName").props.value).toBe("Jan");
    await fireEvent.changeText(screen.getByTestId("profile-firstName"), "A");
    await fireEvent.press(screen.getByTestId("profile-submit"));
    expect(screen.getByText("Imię musi mieć minimum 2 znaki")).toBeOnTheScreen();
    expect(mockSession.session.updateProfile).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("profile-firstName"), " Adam ");
    await fireEvent.changeText(screen.getByTestId("profile-lastName"), "K");
    await fireEvent.press(screen.getByTestId("profile-submit"));
    expect(screen.getByText("Nazwisko musi mieć minimum 2 znaki")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("profile-lastName"), " "); // optional since #171
    await fireEvent.press(screen.getByTestId("profile-submit"));
    expect(await screen.findByText(PROFILE_SAVED_TEXT)).toBeOnTheScreen();
    expect(screen.queryByTestId("profile-firstName")).toBeNull();
    expect(mockSession.session.updateProfile).toHaveBeenCalledWith({ firstName: "Adam", lastName: "", phone: null });
  });

  it("changes the password; a wrong current password (403) shows the server text and keeps the dialog", async () => {
    mockSession.session.changePassword.mockRejectedValueOnce(new HttpError(403, "Nieprawidłowe hasło", {})).mockResolvedValueOnce(undefined);
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-password"));
    await fireEvent.changeText(screen.getByTestId("password-current"), "zle");
    await fireEvent.changeText(screen.getByTestId("password-new"), "12345");
    await fireEvent.press(screen.getByTestId("password-submit"));
    expect(screen.getByText("Hasło musi mieć co najmniej 8 znaków")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("password-new"), "samehasloxx");
    await fireEvent.press(screen.getByTestId("password-submit"));
    expect(screen.getByText("Hasło musi zawierać literę i cyfrę")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("password-new"), "nowe-haslo1");
    await fireEvent.changeText(screen.getByTestId("password-confirm"), "inne-haslo");
    await fireEvent.press(screen.getByTestId("password-submit"));
    expect(screen.getByText("Hasła nie są identyczne")).toBeOnTheScreen();
    expect(mockSession.session.changePassword).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("password-confirm"), "nowe-haslo1");
    await fireEvent.press(screen.getByTestId("password-submit"));
    expect(await screen.findByText("Nieprawidłowe hasło")).toBeOnTheScreen();
    expect(mockSession.logout).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("password-current"), "dobre");
    await fireEvent.press(screen.getByTestId("password-submit"));
    expect(await screen.findByText(PASSWORD_CHANGED_TEXT)).toBeOnTheScreen();
    expect(mockSession.session.changePassword).toHaveBeenLastCalledWith("dobre", "nowe-haslo1");
    await fireEvent.press(screen.getByTestId("password-close"));
    expect(screen.queryByText(PASSWORD_CHANGED_TEXT)).toBeNull();
  });

  it("changes the e-mail: password plus new address, then the note to check the new inbox; 409 is shown as is", async () => {
    mockSession.session.changeEmail.mockRejectedValueOnce(new HttpError(409, "Użytkownik z tym emailem już istnieje", {})).mockResolvedValueOnce(undefined);
    await renderThemed(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId("settings-email"));
    await fireEvent.changeText(screen.getByTestId("email-new"), " nowy@x.pl ");
    await fireEvent.press(screen.getByTestId("email-submit"));
    expect(screen.getByText("Wpisz hasło, aby potwierdzić.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("email-password"), "haslo1");
    await fireEvent.press(screen.getByTestId("email-submit"));
    expect(await screen.findByText("Użytkownik z tym emailem już istnieje")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("email-submit"));
    expect(await screen.findByText(emailChangeSentText("nowy@x.pl"))).toBeOnTheScreen();
    expect(mockSession.session.changeEmail).toHaveBeenLastCalledWith("haslo1", "nowy@x.pl");
  });

  it("offline: the three account rows are disabled and say why", async () => {
    mockSync.offline = true;
    await renderThemed(<SettingsScreen />);
    expect(screen.getByText(ACCOUNT_OFFLINE)).toBeOnTheScreen();
    for (const id of ["settings-profile", "settings-password", "settings-email"]) {
      expect(screen.getByTestId(id).props.accessibilityState.disabled).toBe(true);
      await fireEvent.press(screen.getByTestId(id));
    }
    expect(screen.queryByTestId("profile-firstName")).toBeNull();
    expect(screen.queryByTestId("password-current")).toBeNull();
    expect(screen.queryByTestId("email-new")).toBeNull();
  });

  it("opens the legal pages and the PWA (data export) in the system browser", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderThemed(<SettingsScreen />);
    for (const id of ["settings-terms", "settings-privacy", "settings-export"]) await fireEvent.press(screen.getByTestId(id));
    expect(openURL.mock.calls.map((c) => c[0])).toEqual([
      "https://gymgate.vercel.app/regulamin.html",
      "https://gymgate.vercel.app/polityka-prywatnosci.html",
      "https://gymgate.vercel.app",
    ]);
  });
});

describe("shareWorkoutsCsv (#210)", () => {
  it("shares the finished workouts from the database as CSV text with the file name as title", async () => {
    const { db, ctx } = setupWorld();
    seedExercise(db, "e1", "Wyciskanie");
    const w = createWorkout(ctx, { workoutName: "Push", workoutDate: "2026-12-10T17:00:00.000Z" });
    const item = addItem(ctx, w.id, "e1");
    addSet(ctx, item.id, { weight: "62.5", repetitions: 6 });
    completeWorkout(ctx, w.id, 3600);
    const share = jest.fn().mockResolvedValue(undefined);
    await shareWorkoutsCsv(db, share, new Date("2026-12-12T10:00:00.000Z"));
    const [{ title, message }] = share.mock.calls[0];
    expect(title).toBe("gymgate-treningi-2026-12-12.csv");
    expect(message.split("\r\n")[1]).toMatch(/^2026-12-10;Push;Wyciskanie;1;62,5;6;;$/);
  });
});

