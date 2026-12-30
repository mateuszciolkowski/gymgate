// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "@/components/ui";
import { SetRowEditable } from "@/features/workouts/components/workout-detail/SetRowEditable";
import { StreakButton } from "@/features/stats/components/StreakButton";
import { move, rollValue, slideMark } from "./motion";

const user = { weeklyGoals: [] };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));

/** jsdom has no Web Animations: every call is written down and ends when the test says so. */
const animate = vi.fn<(...args: unknown[]) => { finished: Promise<void>; cancel: () => void }>(() => ({ finished: Promise.resolve(), cancel: vi.fn() }));
let reduced = false;
beforeEach(() => {
  reduced = false;
  localStorage.clear();
  animate.mockClear();
  Object.assign(Element.prototype, { animate });
  vi.stubGlobal("CSS", { supports: () => false });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduced-motion") && reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (Element.prototype as Partial<Element>).animate;
});

it("reduced motion runs nothing and leaves nothing on the page (ADR 138)", async () => {
  reduced = true;
  document.body.innerHTML = '<div id="box"><b id="a"></b><b id="b"></b></div>';
  const [box, a, b] = ["box", "a", "b"].map((id) => document.getElementById(id)!);
  await move(a, [{ opacity: 0 }], 100);
  rollValue(a!, "60", true, 100);
  slideMark(a, b, box);
  expect(animate).not.toHaveBeenCalled();
  expect(box!.children).toHaveLength(2);
  document.body.innerHTML = "";
});

it("only transform and opacity move; a closed window leaves a copy nobody can use, and then nothing", async () => {
  const ui = (open: boolean) => (
    <Modal isOpen={open} onClose={vi.fn()} title="Okno">
      <button>Zapisz</button>
    </Modal>
  );
  const { rerender } = render(ui(true));
  rerender(ui(false));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: "Zapisz" })).toBeNull();
  expect(animate).toHaveBeenCalled();
  for (const [frames] of animate.mock.calls) for (const f of frames as object[]) for (const k of Object.keys(f)) expect(["transform", "opacity"]).toContain(k);
  await vi.waitFor(() => expect(document.body.textContent).not.toContain("Zapisz"));
});

it("no curve that Safari cannot play smoothly (ADR 161)", () => {
  const all = ["index", ...["grafit", "bursztyn", "granat", "talerze"].map((n) => `styles/skins/${n}`)].map((n) => readFileSync(`src/${n}.css`, "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  expect(all.length).toBeGreaterThan(1000);
  expect(all).not.toMatch(/\blinear\(|backdrop-filter/);
  for (const [, y1, y2] of all.matchAll(/cubic-bezier\([^,]+,\s*([^,]+),[^,]+,\s*([^)]+)\)/g)) for (const y of [y1, y2]) expect(Math.abs(Number(y) - 0.5)).toBeLessThanOrEqual(0.5);
});

it("the reached week goal plays once a week", () => {
  const day = new Date().toISOString();
  const workouts = Array.from({ length: 7 }, (_, i) => ({ id: String(i), status: "COMPLETED", workoutDate: day, items: [] }));
  const ui = <StreakButton workouts={workouts as never} />;
  render(ui).unmount();
  const first = animate.mock.calls.length;
  const seen = localStorage.getItem("weekGoalSeen");
  render(ui);
  // Nothing without the goal; with it, once.
  expect([first > 0, !!seen, animate.mock.calls.length - first]).toEqual([true, true, 0]);
});

it("the record is named on its row, also for a screen reader", () => {
  const set = { id: "s1", itemId: "i1", setNumber: 1, weight: "85", repetitions: 5, createdAt: "", updatedAt: "" };
  render(<SetRowEditable set={set} position={1} itemId="i1" onSave={vi.fn()} onDelete={vi.fn()} record />);
  expect(screen.getByText("Rekord")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /85 kg × 5, rekord/ }));
});
