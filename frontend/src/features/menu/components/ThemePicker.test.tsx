// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import { CUSTOM_ACCENTS, CUSTOM_THEME_STORAGE_KEY, hexToHsv, hsvToHex } from "@/utils/customTheme";
import { ThemePicker } from "./ThemePicker";
import { VALID_THEMES, type Theme } from "@/hooks/useTheme";
import { themeInMode } from "@/utils/themeMode";
import { CALM_THEMES, CLASSIC_THEMES, CRAZY_THEMES, themeLabel } from "./themeOptions";

afterEach(cleanup);

const open = (theme: Theme = "dark", followSystem = false) => {
  const setTheme = vi.fn();
  const setFollowSystem = vi.fn();
  const onClose = vi.fn();
  render(<ThemePicker theme={theme} setTheme={setTheme} followSystem={followSystem} setFollowSystem={setFollowSystem} onClose={onClose} />);
  return { setTheme, setFollowSystem, onClose };
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const swatches = () => screen.getAllByTestId(/^theme-[a-z]+(-dark|-light)?$/).filter((e) => e.hasAttribute("aria-pressed") && e.dataset.testid !== "theme-custom");

describe("ThemePicker (ADR 092)", () => {
  afterEach(() => localStorage.clear());

  it("shows every theme of the current mode on one screen, classic first, then calm and crazy", () => {
    open("light");
    expect(swatches().map((e) => e.textContent)).toEqual([
      "Mięta", "Błękit", "Żar", "Róż", "Kreda", "Las", "Piernik", "Fiord", "Grafit", "Bursztyn", "Granat", "Talerze",
    ]);
    expect(screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual(["Spokojne", "Szalone"]);
    expect(button("Mięta").getAttribute("aria-pressed")).toBe("true");
    expect(swatches().filter((e) => e.getAttribute("aria-pressed") === "true")).toHaveLength(1);
  });

  it("offers both variants of every selectable theme", () => {
    const ids = [...CLASSIC_THEMES, ...CALM_THEMES, ...CRAZY_THEMES].flatMap((f) => [f.dark.id, f.light.id]);
    expect([...ids, "custom"].sort()).toEqual([...VALID_THEMES].sort());
    for (const f of [...CLASSIC_THEMES, ...CALM_THEMES, ...CRAZY_THEMES]) expect(themeInMode(f.dark.id, "light")).toBe(f.light.id);
  });

  it("a tap applies the theme and leaves the window open; 'Gotowe' closes it", () => {
    const { setTheme, onClose } = open();
    fireEvent.click(button("Granat"));
    expect(setTheme).toHaveBeenLastCalledWith("granat-dark");
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(button("Gotowe"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("'Jasny' picks the light variant of the current theme and stops following the phone", () => {
    const { setTheme, setFollowSystem } = open("ember", true);
    expect(button("Jak telefon").getAttribute("aria-pressed")).toBe("true");
    expect(button("Ciemny").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button("Jasny"));
    expect(setTheme).toHaveBeenLastCalledWith("ember-light");
    expect(setFollowSystem).toHaveBeenLastCalledWith(false);
  });

  it("'Jak telefon' turns following on", () => {
    const { setFollowSystem } = open();
    fireEvent.click(button("Jak telefon"));
    expect(setFollowSystem).toHaveBeenLastCalledWith(true);
  });

  it("the menu names a theme by its variant", () => {
    expect(["dark", "light", "ember-light", "piernik-light", "custom"].map((t) => themeLabel(t as Theme))).toEqual(["Szmaragd", "Mięta", "Żar", "Piernik", "Własny"]);
  });
});

describe("ThemePicker custom theme (ADR 033)", () => {
  afterEach(() => localStorage.clear());
  const stored = () => JSON.parse(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)!);
  const openEditor = (theme: Theme = "dark") => {
    const spies = open(theme);
    fireEvent.click(screen.getByTestId("theme-custom"));
    spies.setTheme.mockClear();
    return spies;
  };

  it("'Własny' applies in the current mode and opens its editor; the arrow and Escape go back to the themes", () => {
    const { setTheme, onClose } = open("sky");
    fireEvent.click(screen.getByTestId("theme-custom"));
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    expect(stored().mode).toBe("light");
    const editor = within(screen.getByTestId("custom-theme"));
    for (const a of CUSTOM_ACCENTS) expect(editor.getByRole("button", { name: a.label })).toBeTruthy();
    expect(editor.getByRole("slider", { name: "Paleta kolorów" })).toBeTruthy();
    expect(editor.getByRole("slider", { name: "Odcień" })).toBeTruthy();
    fireEvent.click(button("Wróć do motywów"));
    expect(screen.queryByTestId("custom-theme")).toBeNull();
    fireEvent.click(screen.getByTestId("theme-custom"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("custom-theme")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("the hex field applies a valid hex in upper case and ignores an invalid one", () => {
    const { setTheme } = openEditor();
    localStorage.clear();
    const field = screen.getByLabelText("Kod koloru") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "#12ab3" } });
    expect(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)).toBeNull();
    expect(setTheme).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "#12ab3g" } });
    expect(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)).toBeNull();
    fireEvent.change(field, { target: { value: "#12ab3f" } });
    expect(stored()).toMatchObject({ accent: "#12AB3F" });
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    expect(field.value).toBe("#12AB3F");
  });

  /** A 200×100 box at (0, 0), so a pointer at (x, y) is at fractions x/200 and y/100. */
  const sized = (el: HTMLElement) => {
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) });
    return el;
  };
  /** jsdom has no PointerEvent, so the position is set on the event by hand. */
  const tap = (el: HTMLElement, clientX: number, clientY: number) => {
    const down = createEvent.pointerDown(el, { pointerId: 1 });
    Object.defineProperties(down, { clientX: { value: clientX }, clientY: { value: clientY } });
    fireEvent(el, down);
    fireEvent.pointerUp(el, { pointerId: 1 });
  };

  it("a tap on the hue strip and on the palette stores the colour from hsvToHex", () => {
    const { setTheme } = openEditor(); // default accent #14BF88
    const { s, v } = hexToHsv("#14BF88");
    const strip = sized(screen.getByRole("slider", { name: "Odcień" }));
    tap(strip, 100, 50);
    expect(stored().accent).toBe(hsvToHex(100 / 200 * 359.9, s, v));
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    const square = sized(screen.getByRole("slider", { name: "Paleta kolorów" }));
    tap(square, 150, 20);
    expect(stored().accent).toBe(hsvToHex(100 / 200 * 359.9, 0.75, 0.8));
  });

  it("only the themes scroll; the preview and the header stay in view", () => {
    open();
    const scroll = screen.getByTestId("theme-sheet-scroll");
    expect(screen.getByTestId("theme-sheet").style.height).toBe("100dvh");
    expect(scroll.className).toContain("overflow-y-auto");
    expect(scroll.contains(screen.getByTestId("theme-preview"))).toBe(false);
    expect(scroll.contains(button("Gotowe"))).toBe(false);
    expect(scroll.compareDocumentPosition(button("Gotowe")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // under the themes (#655)
  });

  it("a swatch stores the accent and selects the custom theme without closing", () => {
    const { setTheme, onClose } = openEditor();
    const swatch = within(screen.getByTestId("custom-theme")).getByRole("button", { name: "Fiolet" });
    fireEvent.click(swatch);
    expect(stored()).toMatchObject({ accent: "#8B5CF6" });
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    expect(onClose).not.toHaveBeenCalled();
    expect(swatch.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.style.getPropertyValue("--gg-a1")).not.toBe("");
  });

  it("the mode switch and the tinted toggle store their settings; a colour keeps the mode", () => {
    openEditor("custom");
    fireEvent.click(button("Jasny"));
    expect(stored()).toMatchObject({ mode: "light", tinted: true });
    const tinted = screen.getByRole("switch", { name: "Tło w kolorze akcentu" });
    expect(tinted.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(tinted);
    expect(stored()).toMatchObject({ mode: "light", tinted: false });
    fireEvent.click(button("Fiolet"));
    expect(stored()).toEqual({ mode: "light", accent: "#8B5CF6", tinted: false });
  });
});
