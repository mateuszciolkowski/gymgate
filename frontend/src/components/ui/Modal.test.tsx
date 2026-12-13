// @vitest-environment jsdom
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "./Modal";

describe("Modal (#175)", () => {
  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Tytuł">
        <input aria-label="pole" />
      </Modal>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it("Escape closes only the top dialog when one opens over another (#255)", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const ui = (innerOpen: boolean) => (
      <Modal isOpen onClose={outer} title="Dół">
        <Modal isOpen={innerOpen} onClose={inner} title="Góra">treść</Modal>
      </Modal>
    );
    render(ui(false)).rerender(ui(true));
    fireEvent.keyDown(window, { key: "Escape" });
    expect([outer.mock.calls.length, inner.mock.calls.length]).toEqual([0, 1]);
    cleanup();
  });

  it("is a labelled dialog, takes focus and gives it back to the trigger", () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>otwórz</button>
          <Modal isOpen={open} onClose={() => setOpen(false)} title="Tytuł">
            <input aria-label="pole" />
          </Modal>
        </>
      );
    }
    render(<Host />);
    const trigger = screen.getByRole("button", { name: "otwórz" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Tytuł" });
    expect(document.activeElement).toBe(dialog);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    cleanup();
  });
});
