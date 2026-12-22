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

  it("no pad with a mouse; typing takes a comma or a dot and ignores letters", () => {
    setTouch(false);
    renderEditor();
    expect(screen.queryByTestId("num-pad")).toBeNull();
    fireEvent.change(field("Ciężar (kg)"), { target: { value: "62.5" } });
    fireEvent.change(field("Ciężar (kg)"), { target: { value: "62,5a" } });
    expect(field("Ciężar (kg)").value).toBe("62,5");
  });
});

describe("last time's weight as a hint (ADR 076)", () => {
  afterEach(cleanup);
  const show = (hint: { weight: string; reps: string }) => {
    const onConfirm = vi.fn();
    render(<SetEditor setNumber={1} defaultWeight="" defaultReps="8" hint={hint} onConfirm={onConfirm} onCancel={vi.fn()} />);
    return onConfirm;
  };
  it("the grey weight is never saved by itself; + counts from it", () => {
    const onConfirm = show({ weight: "67.5", reps: "8" });
    const input = screen.getByLabelText("Ciężar (kg)") as HTMLInputElement;
    expect([input.value, input.placeholder]).toEqual(["", "67,5"]);
    fireEvent.click(screen.getByText("Zapisz serię"));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText("Wpisz ciężar. Szare 67,5 kg to wynik z ostatniego razu.")).toBeTruthy();
    const plus = screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" });
    fireEvent.pointerDown(plus);
    fireEvent.pointerUp(plus);
    fireEvent.click(plus);
    fireEvent.click(screen.getByText("Zapisz serię"));
    expect(onConfirm).toHaveBeenCalledWith(70, 8);
  });
  it("a last weight of 0 (bodyweight) is no hint: empty saves 0 as before", () => {
    const onConfirm = show({ weight: "0", reps: "8" });
    expect(screen.queryByText(/^Ostatnio/)).toBeNull();
    fireEvent.click(screen.getByText("Zapisz serię"));
    expect(onConfirm).toHaveBeenCalledWith(0, 8);
  });
});
