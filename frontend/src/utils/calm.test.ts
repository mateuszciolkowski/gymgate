// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let gap = 17;
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  localStorage.clear();
  document.documentElement.removeAttribute("data-calm");
  let at = 0;
  vi.stubGlobal("requestAnimationFrame", (f: (at: number) => void) => setTimeout(() => f((at += gap)), gap));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const marked = () => document.documentElement.hasAttribute("data-calm");

it("30 frames a second switch the animations off, 60 bring them back, also after a restart (ADR 161)", async () => {
  const { watchCalm, isCalm } = await import("./calm");
  gap = 17;
  watchCalm();
  await vi.advanceTimersByTimeAsync(3000);
  expect([isCalm(), marked()]).toEqual([false, false]);
  gap = 33;
  await vi.advanceTimersByTimeAsync(61_000);
  expect([isCalm(), marked()]).toEqual([true, true]);
  vi.resetModules();
  const again = await import("./calm");
  again.watchCalm();
  expect(again.isCalm()).toBe(true);
  gap = 8;
  await vi.advanceTimersByTimeAsync(3000);
  expect([again.isCalm(), marked(), localStorage.length]).toEqual([false, false, 0]);
});

it("a few late frames are a long task, not a slow phone", async () => {
  const { judge } = await import("./calm");
  expect(judge([17, 120, 17, 90, 17, 60, 17, 40], false)).toBe(false);
  expect(judge([33, 34, 33, 90, 33, 33, 34, 33], false)).toBe(true);
  expect(judge([25, 25, 25, 25], true)).toBe(true);
});
