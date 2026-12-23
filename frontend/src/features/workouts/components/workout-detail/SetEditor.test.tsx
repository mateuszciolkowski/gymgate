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

  it("scrolls the edited row above the panel, again when the panel grows by the error line (#479)", () => {
    setTouch(true);
    let resized = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { resized = cb; } observe() {} disconnect = disconnect; });
    const reveal = vi.fn();
    const had = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = reveal;
    const { unmount } = renderEditor();
    expect(reveal).toHaveBeenCalledTimes(1);
    resized();
    expect(reveal).toHaveBeenCalledTimes(2);
    unmount();
    expect(disconnect).toHaveBeenCalled();
    Element.prototype.scrollIntoView = had;
  });

  it("the panel stays when the field loses focus, and the digits still go to that field", () => {
    setTouch(true);
    renderEditor();
    fireEvent.focus(field("Powtórzenia"));
    fireEvent.blur(field("Powtórzenia"));
    tap("5");
    expect(field("Powtórzenia").value).toContain("5");
    expect(field("Ciężar (kg)").value).toBe("60");
  });

  it("the row in the list shows the values as they change", () => {
    setTouch(true);
    renderEditor();
    expect(screen.getByTestId("set-in-editor").textContent).toBe("Seria 160kg ×8");
    tap("7", "Przecinek", "5", "Zwiększ powtórzenia o 1");
    expect(screen.getByTestId("set-in-editor").textContent).toBe("Seria 17,5kg ×9");
  });

  it("makes the room on the scrolling <main>, not the body, until the last editor closes (#345)", () => {
    setTouch(true);
    const main = document.createElement("main");
    main.style.paddingBottom = "96px";
    main.style.scrollPaddingBottom = "96px";
    document.body.appendChild(main);
    const Two = ({ n }: { n: number }) => (
      <>{[1, 2].slice(2 - n).map((i) => <SetEditor key={i} setNumber={i} defaultWeight="60" defaultReps="8" onConfirm={vi.fn()} onCancel={vi.fn()} />)}</>
    );
    const { rerender } = render(<Two n={2} />, { container: main });
    expect(main.style.paddingBottom).toBe("12px"); // the panel has no height in jsdom
    expect(main.style.scrollPaddingBottom).toBe("0px");
    expect(document.body.style.paddingBottom).toBe("");
    rerender(<Two n={1} />);
    expect(main.style.paddingBottom).toBe("12px");
    rerender(<Two n={0} />);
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
