// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SetEditor } from "./SetEditor";

const setTouch = (coarse: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: coarse }));

describe("number pad of the set editor (#262)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const renderEditor = (onConfirm = vi.fn()) =>
    render(<SetEditor setNumber={1} defaultWeight="60" defaultReps="8" onConfirm={onConfirm} onCancel={vi.fn()} />);
  const tap = (...names: string[]) => names.forEach((name) => fireEvent.click(screen.getByRole("button", { name })));
  const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

  it("a touch screen gets the pad and no phone keyboard; the first digit replaces the value, backspace removes one", () => {
    setTouch(true);
    const onConfirm = vi.fn();
    renderEditor(onConfirm);
    expect(field("Ciężar (kg)").inputMode).toBe("none");
    tap("7", "2", "Przecinek", "Przecinek", "5", "0", "Usuń cyfrę");
    expect(field("Ciężar (kg)").value).toBe("72,5");
    fireEvent.focus(field("Powtórzenia"));
    expect(screen.queryByRole("button", { name: "Przecinek" })).toBeNull();
    tap("1", "0", "Zapisz serię");
    expect(onConfirm).toHaveBeenCalledWith(72.5, 10);
  });

  it("hides when the field loses focus and gives the page its space back", () => {
    setTouch(true);
    renderEditor();
    expect(document.body.style.paddingBottom).not.toBe("");
    fireEvent.blur(field("Ciężar (kg)"));
    expect(screen.queryByTestId("num-pad")).toBeNull();
    expect(document.body.style.paddingBottom).toBe("");
  });

  it("no pad with a mouse; typing takes a comma or a dot and ignores letters", () => {
    setTouch(false);
    renderEditor();
    expect(screen.queryByTestId("num-pad")).toBeNull();
    fireEvent.change(field("Ciężar (kg)"), { target: { value: "62.5" } });
    fireEvent.change(field("Ciężar (kg)"), { target: { value: "62,5a" } });
    expect(field("Ciężar (kg)").value).toBe("62,5");
  });
});
