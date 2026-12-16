// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { Button } from "@/components/ui/Button";
import { BottomNavigation } from "@/components/navigation/BottomNavigation";
import { CUSTOM_THEME_STORAGE_KEY } from "@/utils/customTheme";
import { useTheme, type Theme } from "./useTheme";

// The real stylesheet, so the theme blocks and the control rules are the ones the app ships (ADR 032).
beforeAll(() => {
  const style = document.createElement("style");
  style.textContent = readFileSync(join(__dirname, "../index.css"), "utf8");
  document.head.append(style);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const html = document.documentElement;

/** jsdom applies the rules but does not substitute var(); resolve one level against <html>. */
const resolve = (value: string) =>
  value.replace(/^var\((--[\w-]+)\)$/, (_, name: string) => getComputedStyle(html).getPropertyValue(name).trim());

function withTheme(theme: Theme) {
  localStorage.setItem("theme", theme);
  return renderHook(() => useTheme());
}

function renderControls() {
  render(
    <>
      <Button>Nowe ćwiczenie</Button>
      <BottomNavigation activeTab="exercises" onTabChange={() => {}} onAddWorkout={() => {}} />
    </>,
  );
  const button = screen.getByRole("button", { name: "Nowe ćwiczenie" });
  const tab = screen.getByRole("button", { name: "Ćwiczenia" });
  const b = getComputedStyle(button);
  const i = getComputedStyle(tab.querySelector("svg")!);
  return {
    transform: resolve(b.textTransform),
    radius: resolve(b.borderRadius),
    cap: resolve(i.strokeLinecap),
    stroke: resolve(i.strokeWidth),
  };
}

describe("theme controls (ADR 032)", () => {
  it("a classic theme keeps the default keywords, button and icons", () => {
    withTheme("steel");
    expect({ ...html.dataset }).toMatchObject({ iconStroke: "auto", nav: "float", navInd: "color", tabs: "pill", btnFont: "body" });
    const c = renderControls();
    expect(c.transform).not.toBe("uppercase");
    expect(c.radius).toBe("var(--gg-radius-md)");
    expect(c.cap).not.toBe("square");
    expect(c.stroke).toBe("");
  });

  it("a crazy theme mirrors its keywords and restyles the button; its icon set keeps its own stroke", () => {
    withTheme("bursztyn-dark");
    expect({ ...html.dataset }).toMatchObject({ iconStroke: "1.75", nav: "bar", navInd: "underline", tabs: "boxed", btnFont: "display", iconSet: "pixel" });
    const c = renderControls();
    expect(c.transform).toBe("uppercase");
    expect(c.radius).toBe("6px");
    expect(c.stroke).toBe("");
  });

  it("a crazy theme on the default icon set restyles the icons' stroke", () => {
    withTheme("grafit-dark");
    expect(html.dataset.iconSet).toBe("default");
    const c = renderControls();
    expect(c.cap).toBe("square");
    expect(c.stroke).toBe("2.4");
  });

  it("switching back to a classic theme or to Własny clears the crazy keywords", () => {
    const { result } = withTheme("talerze-dark");
    expect(html.dataset.navInd).toBe("plates");
    act(() => result.current.setTheme("ember"));
    expect(html.dataset.navInd).toBe("color");
    localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify({ mode: "light", accent: "#8B5CF6", tinted: false }));
    act(() => result.current.setTheme("custom"));
    expect({ ...html.dataset }).toMatchObject({ iconStroke: "auto", nav: "float", tabs: "pill", iconSet: "default" });
  });

  it("every nav tab carries its slot for the Talerze plates, the centre action being 3", () => {
    render(<BottomNavigation activeTab="trainings" onTabChange={() => {}} onAddWorkout={() => {}} />);
    const slots = ["Treningi", "Ćwiczenia", "Plany", "Statystyki"].map(
      (name) => screen.getByRole("button", { name }).getAttribute("data-pos"),
    );
    expect(slots).toEqual(["1", "2", "4", "5"]);
  });
});
