import { Text, Pressable } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { CUSTOM_THEME_STORAGE_KEY, customThemeColors, type CustomThemeSettings } from "@/domain/customTheme";
import {
  customThemeFrom,
  DEFAULT_THEME,
  resolveTheme,
  THEME_STORAGE_KEY,
  ThemeProvider,
  useTheme,
  type ThemeStorage,
} from "./ThemeProvider";
import { themes } from "./themes.generated";

function fakeStorage(
  initial: Record<string, string> = {},
): ThemeStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => {
      data[k] = v;
    },
  };
}

function Probe() {
  const { themeName, theme, setTheme } = useTheme();
  return (
    <>
      <Text testID="name">{themeName}</Text>
      <Text testID="bg">{theme.colors.bg}</Text>
      <Pressable testID="pick" onPress={() => setTheme("light")}>
        <Text>pick</Text>
      </Pressable>
    </>
  );
}

describe("ThemeProvider", () => {
  it("defaults to the PWA default theme (dark)", async () => {
    await render(
      <ThemeProvider storage={fakeStorage()}>
        <Probe />
      </ThemeProvider>,
    );
    expect(DEFAULT_THEME).toBe("dark");
    expect(screen.getByTestId("name").props.children).toBe("dark");
    expect(screen.getByTestId("bg").props.children).toBe(themes.dark.colors.bg);
  });

  it("restores a stored theme", async () => {
    await render(
      <ThemeProvider storage={fakeStorage({ [THEME_STORAGE_KEY]: "violet" })}>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("name").props.children).toBe("violet");
  });

  it("restores a removed theme as the closest kept one", async () => {
    await render(
      <ThemeProvider storage={fakeStorage({ [THEME_STORAGE_KEY]: "crimson" })}>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("name").props.children).toBe("ember");
  });

  it("accepts the crazy theme ids (ADR 032)", () => {
    expect(resolveTheme("granat-light")).toBe("granat-light");
    expect(resolveTheme("talerze-dark")).toBe("talerze-dark");
    expect(resolveTheme("granat")).toBe("dark");
  });

  it("accepts the custom theme id (ADR 033)", () => {
    expect(resolveTheme("custom")).toBe("custom");
  });

  it("builds the custom theme from its settings on the classic base of the same mode", async () => {
    const settings: CustomThemeSettings = { mode: "light", accent: "#8B5CF6", tinted: false };
    const t = customThemeFrom(settings);
    const derived = customThemeColors(settings);
    expect(t.isDark).toBe(false);
    expect(t.shadow).toEqual(themes.light.shadow);
    expect(Object.keys(t.colors).sort()).toEqual(Object.keys(themes.light.colors).sort());
    expect(t.colors.bg).toBe(derived.bg);
    expect(t.colors.borderMed).toBe(derived["border-med"]);
    expect(t.colors.onAccent).toBe(derived["on-accent"]);
    expect(t.colors.activeBg).toBe(derived["active-bg"]);

    await render(
      <ThemeProvider
        storage={fakeStorage({ [THEME_STORAGE_KEY]: "custom", [CUSTOM_THEME_STORAGE_KEY]: JSON.stringify(settings) })}
      >
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("name").props.children).toBe("custom");
    expect(screen.getByTestId("bg").props.children).toBe(derived.bg);
  });

  it("gives display text the theme's font and title transform", async () => {
    function DisplayProbe() {
      const { display } = useTheme();
      return <Text testID="display">{JSON.stringify([display(800), display(800, true)])}</Text>;
    }
    const shown = async (theme: string) => {
      await render(
        <ThemeProvider storage={fakeStorage({ [THEME_STORAGE_KEY]: theme })}>
          <DisplayProbe />
        </ThemeProvider>,
      );
      return JSON.parse(screen.getByTestId("display").props.children);
    };
    expect(await shown("dark")).toEqual([{ fontFamily: "DMSans_700Bold" }, { fontFamily: "DMSans_700Bold" }]);
    const grafit = await shown("grafit-dark");
    expect(grafit[0]).toEqual({ fontFamily: "BarlowCondensed_800ExtraBold" });
    expect(grafit[1]).toEqual({ fontFamily: "BarlowCondensed_800ExtraBold", textTransform: "uppercase" });
    expect((await shown("kontrast-light"))[0]).toEqual({ fontFamily: "InterTight_800ExtraBold" });
  });

  it("ignores an invalid stored theme", async () => {
    await render(
      <ThemeProvider storage={fakeStorage({ [THEME_STORAGE_KEY]: "nope" })}>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("name").props.children).toBe("dark");
  });

  it("persists the choice", async () => {
    const storage = fakeStorage();
    await render(
      <ThemeProvider storage={storage}>
        <Probe />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByTestId("pick"));
    expect(screen.getByTestId("name").props.children).toBe("light");
    expect(storage.data[THEME_STORAGE_KEY]).toBe("light");
  });

  it("survives a throwing storage", async () => {
    const broken: ThemeStorage = {
      getItemSync: () => {
        throw new Error("x");
      },
      setItemSync: () => {
        throw new Error("x");
      },
    };
    await render(
      <ThemeProvider storage={broken}>
        <Probe />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByTestId("pick"));
    expect(screen.getByTestId("name").props.children).toBe("light");
  });
});
