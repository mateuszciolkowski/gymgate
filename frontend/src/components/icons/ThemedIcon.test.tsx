// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, renderHook, screen, within } from "@testing-library/react";
import iconSets from "../../../../shared/icons/iconSets.json";
import { BottomNavigation } from "@/components/navigation/BottomNavigation";
import { ThemePicker } from "@/features/menu/components/ThemePicker";
import { VALID_THEMES, themeClasses, useTheme, type Theme } from "@/hooks/useTheme";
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
  it("every theme of index.css names a set that exists", () => {
    for (const t of VALID_THEMES) {
      const el = document.createElement("div");
      el.className = themeClasses(t);
      document.body.append(el);
      const set = getComputedStyle(el).getPropertyValue("--gg-icon-set").trim();
      el.remove();
      expect([t, set === "default" || set in iconSets]).toEqual([t, true]);
    }
  });

  it("a crazy theme draws the tab icons from its set", () => {
    withTheme("bursztyn-dark");
    render(<BottomNavigation activeTab="trainings" onTabChange={() => {}} onAddWorkout={() => {}} />);
    const home = navIcon("Start");
    expect(home.classList.contains("gg-iconset")).toBe(true);
    expect(home.querySelector("path")!.getAttribute("d")).toBe((iconSets.pixel.home.nodes[0][1] as { d: string }).d);
  });

  it("a classic theme keeps the default icons", () => {
    withTheme("steel");
    render(<BottomNavigation activeTab="trainings" onTabChange={() => {}} onAddWorkout={() => {}} />);
    const home = navIcon("Start");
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

  it("the picker's live preview draws its icon in the current theme's set", () => {
    withTheme("bursztyn-dark");
    render(<ThemePicker theme="bursztyn-dark" setTheme={() => {}} followSystem={false} setFollowSystem={() => {}} onClose={() => {}} />);
    expect(within(screen.getByTestId("theme-preview")).queryAllByText("rekord")).toHaveLength(1);
    expect(screen.getByTestId("theme-preview").querySelector(".gg-iconset")).not.toBeNull();
  });
});
