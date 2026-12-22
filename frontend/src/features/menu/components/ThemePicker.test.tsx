// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import { CUSTOM_ACCENTS, CUSTOM_THEME_STORAGE_KEY, hexToHsv, hsvToHex } from "@/utils/customTheme";
import { ThemePicker } from "./ThemePicker";
import { themeLabel } from "./themeOptions";

afterEach(cleanup);

const open = (theme = "dark" as const) => {
  const setTheme = vi.fn();
  const onClose = vi.fn();
  render(<ThemePicker theme={theme} setTheme={setTheme} onClose={onClose} />);
  return { setTheme, onClose };
};

describe("ThemePicker crazy themes (ADR 032)", () => {
  it("shows the 'Crazy themes' section with nine cards in order", () => {
    open();
    expect(screen.getByText("Crazy themes")).toBeTruthy();
    const cards = screen.getAllByTestId(/^crazy-theme-/).map((c) => c.dataset.testid);
    expect(cards).toEqual(
      ["grafit", "bursztyn", "granat", "talerze"].map((b) => `crazy-theme-${b}`),
    );
  });

  it("the card picks the variant on its switch (default: the theme's first) and closes", () => {
    const { setTheme, onClose } = open();
    fireEvent.click(within(screen.getByTestId("crazy-theme-bursztyn")).getByText("Bursztyn"));
    expect(setTheme).toHaveBeenLastCalledWith("bursztyn-dark");
    fireEvent.click(within(screen.getByTestId("crazy-theme-grafit")).getByText("Grafit"));
    expect(setTheme).toHaveBeenLastCalledWith("grafit-dark");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("the switch picks its variant at once and the card follows it", () => {
    const { setTheme, onClose } = open();
    const card = screen.getByTestId("crazy-theme-talerze");
    fireEvent.click(within(card).getByRole("button", { name: "Jasny" }));
    expect(setTheme).toHaveBeenLastCalledWith("talerze-light");
    expect(onClose).not.toHaveBeenCalled();
    expect(within(card).getByRole("button", { name: "Jasny" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(card).getByText("Talerze"));
    expect(setTheme).toHaveBeenLastCalledWith("talerze-light");
  });

  it("outlines the active crazy theme and starts its switch on the active variant", () => {
    render(<ThemePicker theme="talerze-light" setTheme={vi.fn()} onClose={vi.fn()} />);
    const card = screen.getByTestId("crazy-theme-talerze");
    expect(card.style.outline).toContain("var(--gg-a1)");
    expect(within(card).getByRole("button", { name: "Jasny" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("crazy-theme-granat").style.outline).toBe("none");
  });
});

describe("ThemePicker calm themes (ADR 082)", () => {
  it("shows four cards; a card picks its dark variant, the switch the light one", () => {
    const { setTheme, onClose } = open();
    const cards = screen.getAllByTestId(/^calm-theme-/).map((c) => c.dataset.testid);
    expect(cards).toEqual(["kreda", "las", "piernik", "fiord"].map((b) => `calm-theme-${b}`));
    const las = screen.getByTestId("calm-theme-las");
    fireEvent.click(within(las).getByRole("button", { name: "Jasny" }));
    expect(setTheme).toHaveBeenLastCalledWith("las-light");
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByTestId("calm-theme-fiord")).getByText("Fiord"));
    expect(setTheme).toHaveBeenLastCalledWith("fiord-dark");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(themeLabel("piernik-light")).toBe("Piernik");
  });
});

describe("ThemePicker custom theme (ADR 033)", () => {
  afterEach(() => localStorage.clear());
  const stored = () => JSON.parse(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)!);

  it("is the first item, above the dark, light and crazy themes, with the editor shown", () => {
    open();
    const headings = screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent);
    expect(headings).toEqual(["Spokojne", "Ciemne", "Jasne", "Crazy themes"]);
    const card = screen.getByTestId("custom-theme");
    expect(card.compareDocumentPosition(screen.getByText("Spokojne")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const a of CUSTOM_ACCENTS) expect(within(card).getByRole("button", { name: a.label })).toBeTruthy();
    expect(within(card).getByRole("slider", { name: "Paleta kolorów" })).toBeTruthy();
    expect(within(card).getByRole("slider", { name: "Odcień" })).toBeTruthy();
    expect(within(card).getByRole("switch", { name: "Tło w kolorze akcentu" })).toBeTruthy();
  });

  it("the hex field applies a valid hex in upper case and ignores an invalid one", () => {
    const { setTheme } = open();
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
    const { setTheme } = open(); // default accent #14BF88
    const { s, v } = hexToHsv("#14BF88");
    const strip = sized(screen.getByRole("slider", { name: "Odcień" }));
    tap(strip, 100, 50);
    expect(stored().accent).toBe(hsvToHex(100 / 200 * 359.9, s, v));
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    const square = sized(screen.getByRole("slider", { name: "Paleta kolorów" }));
    tap(square, 150, 20);
    expect(stored().accent).toBe(hsvToHex(100 / 200 * 359.9, 0.75, 0.8));
  });

  it("the sheet is bounded by the visible screen and its content scrolls", () => {
    open();
    const sheet = screen.getByTestId("theme-sheet");
    expect(sheet.style.maxHeight).toContain("100dvh");
    expect(sheet.style.maxHeight).toContain("safe-area-inset-top");
    expect(screen.getByTestId("theme-sheet-scroll").className).toContain("overflow-y-auto");
    expect(within(sheet).getByRole("button", { name: "Zamknij" })).toBeTruthy();
  });

  it("a swatch stores the accent and selects the custom theme without closing", () => {
    const { setTheme, onClose } = open();
    const swatch = within(screen.getByTestId("custom-theme")).getByRole("button", { name: "Fiolet" });
    fireEvent.click(swatch);
    expect(stored()).toMatchObject({ accent: "#8B5CF6" });
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    expect(onClose).not.toHaveBeenCalled();
    expect(swatch.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.style.getPropertyValue("--gg-a1")).not.toBe("");
  });

  it("the mode switch and the tinted toggle store their settings", () => {
    const { setTheme } = open();
    const card = screen.getByTestId("custom-theme");
    fireEvent.click(within(card).getByRole("button", { name: "Jasny" }));
    expect(stored()).toMatchObject({ mode: "light" });
    const tinted = within(card).getByRole("switch", { name: "Tło w kolorze akcentu" });
    expect(tinted.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(tinted);
    expect(stored()).toMatchObject({ mode: "light", tinted: false });
    expect(tinted.getAttribute("aria-checked")).toBe("false");
    expect(setTheme).toHaveBeenCalledTimes(2);
    expect(setTheme).toHaveBeenLastCalledWith("custom");
  });

  it("the preview picks the custom theme and closes; the menu calls it 'Własny'", () => {
    const { setTheme, onClose } = open();
    fireEvent.click(within(screen.getByTestId("custom-theme")).getByText("Twój kolor akcentu"));
    expect(setTheme).toHaveBeenLastCalledWith("custom");
    expect(onClose).toHaveBeenCalled();
    expect(themeLabel("custom")).toBe("Własny");
  });
});
