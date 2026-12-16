// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemePicker } from "./ThemePicker";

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
