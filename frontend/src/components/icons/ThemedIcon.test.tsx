// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, renderHook, screen, within } from "@testing-library/react";
import iconSets from "../../../../shared/icons/iconSets.json";
import { BottomNavigation } from "@/components/navigation/BottomNavigation";
import { ThemePicker } from "@/features/menu/components/ThemePicker";
import { VALID_THEMES, iconSetFor, themeClasses, useTheme, type Theme } from "@/hooks/useTheme";
import { ThemedIcon } from "./ThemedIcon";

// The real stylesheet: --gg-icon-set per theme block, mirrored as data-icon-set by useTheme.
beforeAll(() => {
  const style = document.createElement("style");
  style.textContent = readFileSync(join(__dirname, "../../index.css"), "utf8");
  document.head.append(style);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const withTheme = (theme: Theme) => {
  localStorage.setItem("theme", theme);
  renderHook(() => useTheme());
};
const navIcon = (name: string) => screen.getByRole("button", { name }).querySelector("svg")!;

describe("theme icon sets", () => {
  it("iconSetFor matches --gg-icon-set of every theme in index.css", () => {
    document.documentElement.className = "";
    for (const t of VALID_THEMES) {
      const el = document.createElement("div");
      el.className = themeClasses(t);
      document.body.append(el);
      const css = getComputedStyle(el).getPropertyValue("--gg-icon-set").trim();
      el.remove();
      expect([t, iconSetFor(t)]).toEqual([t, css]);
    }
  });

  it("a crazy theme draws the tab icons from its set", () => {
    withTheme("bursztyn-dark");
    render(<BottomNavigation activeTab="trainings" onTabChange={() => {}} onAddWorkout={() => {}} />);
    const home = navIcon("Treningi");
    expect(home.classList.contains("gg-iconset")).toBe(true);
    expect(home.querySelector("path")!.getAttribute("d")).toBe((iconSets.pixel.home.nodes[0][1] as { d: string }).d);
  });

  it("a classic theme keeps the default icons", () => {
    withTheme("steel");
    render(<BottomNavigation activeTab="trainings" onTabChange={() => {}} onAddWorkout={() => {}} />);
    const home = navIcon("Treningi");
    expect(home.classList.contains("gg-iconset")).toBe(false);
    expect(home.classList.contains("gg-icon")).toBe(true);
  });

  it("under 16px the faint layers are dropped; the accent tone takes the theme's a1", () => {
    const fallback = <svg data-testid="default" />;
    const { container } = render(
      <>
        <ThemedIcon id="chevronRight" size={14} set="duotone">{fallback}</ThemedIcon>
        <ThemedIcon id="chevronRight" size={24} set="duotone">{fallback}</ThemedIcon>
        <ThemedIcon id="home" size={24} set="duotone">{fallback}</ThemedIcon>
      </>,
    );
    const [small, big, home] = container.querySelectorAll("svg");
    expect(small.children).toHaveLength(1);
    expect(big.children).toHaveLength(2);
    expect(home.querySelector('[fill="var(--gg-a1)"]')).not.toBeNull();
  });

  it("every theme preview in the picker shows its four tab icons in its own set", () => {
    render(<ThemePicker theme="dark" setTheme={() => {}} onClose={() => {}} />);
    const rows = screen.getAllByTestId("theme-preview-icons");
    for (const row of rows) expect(row.querySelectorAll("svg")).toHaveLength(4);
    const bursztyn = within(screen.getByTestId("crazy-theme-bursztyn")).getByTestId("theme-preview-icons");
    expect([...bursztyn.querySelectorAll("svg")].map((s) => s.dataset.icon)).toEqual(["home", "workouts", "plans", "stats"]);
    const custom = within(screen.getByTestId("custom-theme")).getByTestId("theme-preview-icons");
    expect(custom.querySelector(".gg-iconset")).toBeNull();
  });
});
