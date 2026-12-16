// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { CUSTOM_ACCENTS, CUSTOM_THEME_STORAGE_KEY } from "@/utils/customTheme";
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
      ["grafit", "bursztyn", "lupek", "zeszyt", "beton", "kontrast", "granat", "szwajcar", "talerze"].map((b) => `crazy-theme-${b}`),
    );
  });

  it("the card picks the variant on its switch (default: the theme's first) and closes", () => {
    const { setTheme, onClose } = open();
    fireEvent.click(within(screen.getByTestId("crazy-theme-zeszyt")).getByText("Zeszyt"));
    expect(setTheme).toHaveBeenLastCalledWith("zeszyt-light");
    fireEvent.click(within(screen.getByTestId("crazy-theme-grafit")).getByText("Grafit"));
    expect(setTheme).toHaveBeenLastCalledWith("grafit-dark");
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("the switch picks its variant at once and the card follows it", () => {
    const { setTheme, onClose } = open();
    const card = screen.getByTestId("crazy-theme-beton");
    fireEvent.click(within(card).getByRole("button", { name: "Ciemny" }));
    expect(setTheme).toHaveBeenLastCalledWith("beton-dark");
    expect(onClose).not.toHaveBeenCalled();
    expect(within(card).getByRole("button", { name: "Ciemny" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(card).getByText("Beton"));
    expect(setTheme).toHaveBeenLastCalledWith("beton-dark");
  });

  it("outlines the active crazy theme and starts its switch on the active variant", () => {
    render(<ThemePicker theme="talerze-light" setTheme={vi.fn()} onClose={vi.fn()} />);
    const card = screen.getByTestId("crazy-theme-talerze");
    expect(card.style.outline).toContain("var(--gg-a1)");
    expect(within(card).getByRole("button", { name: "Jasny" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("crazy-theme-granat").style.outline).toBe("none");
  });
});

describe("ThemePicker custom theme (ADR 033)", () => {
  afterEach(() => localStorage.clear());
  const stored = () => JSON.parse(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)!);

  it("sits between the light themes and the crazy themes, with the editor shown", () => {
    open();
    const headings = screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent);
    expect(headings).toEqual(["Ciemne", "Jasne", "Własny", "Crazy themes"]);
    const card = screen.getByTestId("custom-theme");
    for (const a of CUSTOM_ACCENTS) expect(within(card).getByRole("button", { name: a.label })).toBeTruthy();
    expect(within(card).getByRole("switch", { name: "Tło w kolorze akcentu" })).toBeTruthy();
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
