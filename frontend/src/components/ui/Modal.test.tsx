// @vitest-environment jsdom
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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

  it("asks before a backdrop click or Escape drops unsaved input (#291)", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} dirty title="Notatki">
        <input aria-label="pole" />
      </Modal>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText("Zostań")).toBeNull();
    fireEvent.click(within(screen.getByRole("dialog", { name: "Niezapisane zmiany" })).getByRole("button", { name: "Zamknij" }));
    expect(screen.queryByText("Niezapisane zmiany")).toBeNull();
    fireEvent.click(document.querySelector(".fixed.inset-0")!);
    fireEvent.click(screen.getByRole("button", { name: "Wyjdź" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it("with onSave the question has 'Zapisz i wyjdź', which saves instead of closing", () => {
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<Modal isOpen onClose={onClose} dirty onSave={onSave} title="Notatki">treść</Modal>);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz i wyjdź" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    cleanup();
  });

  it("closes at once on a backdrop click when nothing was typed", () => {
    const onClose = vi.fn();
    render(<Modal isOpen onClose={onClose} title="Notatki">treść</Modal>);
    fireEvent.click(document.querySelector(".fixed.inset-0")!);
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
  });
});
