// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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

  it("scrolls the editor above the open pad again when it grows, e.g. by the error line (#479)", () => {
    setTouch(true);
    let resized = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { resized = cb; } observe() {} disconnect = disconnect; });
    const reveal = vi.fn();
    const had = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = reveal;
    renderEditor();
    expect(reveal).toHaveBeenCalledTimes(1);
    resized();
    expect(reveal).toHaveBeenCalledTimes(2);
    fireEvent.blur(field("Ciężar (kg)"));
    expect(disconnect).toHaveBeenCalled();
    Element.prototype.scrollIntoView = had;
  });

  it("hides when the field loses focus and gives the page its space back", () => {
    setTouch(true);
    renderEditor();
    expect(document.body.style.paddingBottom).not.toBe("");
    fireEvent.blur(field("Ciężar (kg)"));
    expect(screen.queryByTestId("num-pad")).toBeNull();
    expect(document.body.style.paddingBottom).toBe("");
  });

  it("makes the room on the scrolling <main>, not the body, and restores its own padding (#345)", () => {
    setTouch(true);
    const main = document.createElement("main");
    main.style.paddingBottom = "96px";
    main.style.scrollPaddingBottom = "96px";
    document.body.appendChild(main);
    render(<SetEditor setNumber={1} defaultWeight="60" defaultReps="8" onConfirm={vi.fn()} onCancel={vi.fn()} />, { container: main });
    expect(main.style.paddingBottom).toContain("236px");
    expect(main.style.scrollPaddingBottom).toBe("0px");
    expect(document.body.style.paddingBottom).toBe("");
    fireEvent.blur(field("Ciężar (kg)"));
    expect(main.style.paddingBottom).toBe("96px");
    expect(main.style.scrollPaddingBottom).toBe("96px");
    main.remove();
  });

  it("an empty weight is asked for, not saved as 0 kg; a typed 0 is saved (ADR 091)", () => {
    setTouch(true);
    const onConfirm = vi.fn();
    render(<SetEditor setNumber={1} defaultWeight="" defaultReps="1" onConfirm={onConfirm} onCancel={vi.fn()} />);
    act(() => field("Powtórzenia").focus());
    tap("Zapisz serię");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText("Wpisz ciężar. Jeśli bez obciążenia, wpisz 0")).toBeTruthy();
    expect(document.activeElement).toBe(field("Ciężar (kg)"));
    tap("0", "Zapisz serię");
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(0, 1);
  });

  it("a bodyweight exercise saves without an added load", () => {
    const onConfirm = vi.fn();
    render(<SetEditor setNumber={1} defaultWeight="" defaultReps="12" bodyweight onConfirm={onConfirm} onCancel={vi.fn()} />);
    tap("Zapisz serię");
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(0, 12);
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
