// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "./Modal";
import { Switch } from "./Switch";
import { BottomNavigation } from "@/components/navigation/BottomNavigation";

// Touch targets >= 44x44 (#168). jsdom has no layout, so these assert the
// technique: either a 44px box (w-11 h-11) or the `.hit-44` class, which
// extends the hit area with an invisible ::before (see index.css; checked
// in a real browser by the Playwright script, vitest blanks CSS imports).

const sources = import.meta.glob<string>("/src/**/*.tsx", { query: "?raw", import: "default", eager: true });
const srcOf = (suffix: string) => Object.entries(sources).find(([k]) => k.endsWith(suffix))?.[1] ?? "";

describe("touch targets (#168)", () => {
  it("no component overrides the global 44px rule with minHeight: 0", () => {
    const offenders = Object.entries(sources)
      .filter(([f, src]) => !/\.test\.tsx$/.test(f) && /minHeight:\s*0\b/.test(src))
      .map(([f]) => f);
    expect(offenders).toEqual([]);
  });

  it("a Switch toggles once from its text and once from the switch itself, never when disabled", () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch checked={false} onChange={onChange} label="Publiczny" description="Opis" />);
    fireEvent.click(screen.getByText("Opis"));
    expect(onChange.mock.calls).toEqual([[true]]);
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledTimes(2);
    rerender(<Switch checked={false} disabled onChange={onChange} label="Publiczny" description="Opis" />);
    fireEvent.click(screen.getByText("Opis"));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("Modal close button and Switch keep a 44px hit area", () => {
    render(
      <Modal isOpen onClose={() => {}} title="T">
        <Switch checked={false} onChange={() => {}} />
      </Modal>,
    );
    const close = screen.getByLabelText("Zamknij");
    expect(close.className).toContain("hit-44");
    expect(close.style.minHeight).toBe("");
    expect(screen.getByRole("switch").className).toContain("hit-44");
    cleanup();
  });

  it("bottom bar tabs are at least 44x44; the menu button left the bar for the top strip (#141)", () => {
    render(<BottomNavigation activeTab="trainings" onTabChange={vi.fn()} onAddWorkout={vi.fn()} />);
    expect(screen.queryByLabelText("Otwórz menu")).toBeNull();
    for (const name of ["Start", "Historia", "Ćwiczenia", "Plany"]) {
      const cls = screen.getByRole("button", { name }).className;
      expect(cls).toContain("min-w-11");
      expect(cls).toMatch(/\bh-(11|\[60px\])/);
    }
    cleanup();
  });

  it("set editors save with a large button; exercise-card icon buttons use .hit-44", () => {
    // "Zapisz serię" is a full Button of size lg, 52 px high (#206, at least 48); "Anuluj" is a 44 px one in the panel's header (ADR 094).
    for (const f of ["SetEditor.tsx"]) {
      const src = srcOf(`/workout-detail/${f}`);
      expect(src.match(/<Button [^>]*size="lg"/g)?.length, f).toBe(1);
      expect(src, f).toMatch(/aria-label=\{cancelLabel\}[^>]*className="[^"]*min-h-11/);
    }
    expect(srcOf("/components/ui/Button.tsx")).toContain("minHeight: 52");
    expect(srcOf("/components/ui/IconButton.tsx")).toContain("hit-44");
    // The top bar's icon buttons are IconButtons (hit-44 inside, checked above), no raw <button> left (#174).
    const topBar = srcOf("/workout-detail/WorkoutTopBar.tsx");
    expect(topBar.match(/<IconButton\b/g)?.length).toBe(4);
    expect(topBar).not.toMatch(/<button\b/);
    for (const f of ["WorkoutItemHeader.tsx"]) {
      const src = srcOf(`/workout-detail/${f}`);
      // Either 44 px itself (w-11 h-11, "⋯" since ADR 080) or a smaller one with .hit-44.
      const iconButtons = src.match(/className="[^"]*\bw-(7|8|9|10|11) h-(7|8|9|10|11)\b[^"]*cursor-pointer[^"]*"/g) ?? [];
      expect(iconButtons.length, f).toBeGreaterThan(0);
      for (const b of iconButtons) expect(b, `${f}: ${b}`).toMatch(/hit-44|\bw-11 h-11\b/);
    }
  });
});
