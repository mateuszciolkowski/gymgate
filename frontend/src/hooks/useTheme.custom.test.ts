// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { CUSTOM_THEME_STORAGE_KEY, customThemeColors } from "@/utils/customTheme";
import { isDarkTheme, resolveTheme, useTheme } from "./useTheme";

afterEach(() => localStorage.clear());

describe("custom theme (ADR 033)", () => {
  it("is stored as itself and is dark or light by its settings", () => {
    expect(resolveTheme("custom")).toBe("custom");
    localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify({ mode: "light", accent: "#8B5CF6", tinted: false }));
    expect(isDarkTheme("custom")).toBe(false);
  });

  it("sets the derived tokens inline on html with the classic class of its mode, and removes them on leaving", () => {
    const settings = { mode: "light" as const, accent: "#8B5CF6", tinted: true };
    localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem("theme", "custom");
    const { result } = renderHook(() => useTheme());
    const html = document.documentElement;
    expect(html.classList.contains("light")).toBe(true);
    for (const [name, value] of Object.entries(customThemeColors(settings)))
      expect(html.style.getPropertyValue(`--gg-${name}`), name).toBe(value);
    act(() => result.current.setTheme("ember"));
    expect(html.classList.contains("ember")).toBe(true);
    expect(html.classList.contains("light")).toBe(false);
    expect(html.style.getPropertyValue("--gg-bg")).toBe("");
  });
});
