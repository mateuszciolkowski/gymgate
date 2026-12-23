// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("'Jak telefon' (ADR 092)", () => {
  afterEach(() => vi.unstubAllGlobals());
  /** A phone whose mode the test flips. */
  const phone = (dark: boolean) => {
    const listeners = new Set<() => void>();
    const query = { matches: dark, addEventListener: (_: string, f: () => void) => listeners.add(f), removeEventListener: (_: string, f: () => void) => listeners.delete(f) };
    vi.stubGlobal("matchMedia", () => query);
    return (to: boolean) => act(() => { query.matches = to; listeners.forEach((f) => f()); });
  };

  it("takes the variant of the phone's mode, follows it live and is kept on the device", () => {
    const flip = phone(false);
    localStorage.setItem("theme", "ember");
    const { result, unmount } = renderHook(() => useTheme());
    expect(result.current.theme).toBe("ember");
    act(() => result.current.setFollowSystem(true));
    expect(result.current.theme).toBe("ember-light");
    flip(true);
    expect(result.current.theme).toBe("ember");
    expect(document.documentElement.classList.contains("ember")).toBe(true);
    unmount();
    phone(false);
    const next = renderHook(() => useTheme()).result;
    expect(next.current).toMatchObject({ theme: "ember-light", followSystem: true });
    act(() => next.current.setFollowSystem(false));
    expect(next.current.theme).toBe("ember-light");
  });

  it("'Własny' keeps its colours and changes its mode", () => {
    const flip = phone(true);
    localStorage.setItem("theme", "custom");
    localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify({ mode: "dark", accent: "#8B5CF6", tinted: false }));
    const { result } = renderHook(() => useTheme());
    act(() => result.current.setFollowSystem(true));
    flip(false);
    expect(result.current.theme).toBe("custom");
    expect(JSON.parse(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY)!)).toEqual({ mode: "light", accent: "#8B5CF6", tinted: false });
    expect(document.documentElement.classList.contains("light")).toBe(true);
  });
});
