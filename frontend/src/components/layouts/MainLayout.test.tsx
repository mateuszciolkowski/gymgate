// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MainLayout } from "./MainLayout";
import { BOTTOM_BAR_GAP, BOTTOM_BAR_SPACE, FORWARD_WHEEL_ATTR } from "./bottomBar";

const bar = (
  <div {...{ [FORWARD_WHEEL_ATTR]: "" }} className="absolute bottom-0">
    <button>Zakończ trening</button>
  </div>
);

describe("MainLayout: content and the floating bottom bar (#345)", () => {
  afterEach(cleanup);

  const setup = () => {
    render(
      <MainLayout bottomBar={bar} topBanner={<div>baner</div>}>
        <p>treść</p>
      </MainLayout>,
    );
    const main = screen.getByRole("main");
    main.scrollBy = vi.fn() as unknown as typeof main.scrollBy;
    return main;
  };

  it("keeps room for the bar, safe-area inset included, as both padding and scroll padding", () => {
    const main = setup();
    expect(BOTTOM_BAR_SPACE).toContain("env(safe-area-inset-bottom");
    expect(BOTTOM_BAR_SPACE).toContain(BOTTOM_BAR_GAP); // the space the bars leave under them (#722)
    expect(main.parentElement!.parentElement!.style.getPropertyValue("--gg-bar-gap")).toBe(BOTTOM_BAR_GAP);
    expect(main.getAttribute("style")).toContain(`padding-bottom: ${BOTTOM_BAR_SPACE}`);
    expect(main.getAttribute("style")).toContain(`scroll-padding-bottom: ${BOTTOM_BAR_SPACE}`);
    expect(main.className).not.toContain("pb-24");
  });

  it("a low screen (a phone held sideways) gets no phone frame, and the frame itself never scrolls", () => {
    const frame = setup().parentElement!;
    expect(`${frame.className} ${frame.parentElement!.className}`).not.toMatch(/(^|\s)(sm|md|lg|xl):/);
    expect(frame.getAttribute("style")).toContain("overflow: clip");
  });

  it("a wheel over the bar scrolls the content; elsewhere the browser handles it", () => {
    const main = setup();
    fireEvent.wheel(screen.getByText("Zakończ trening"), { deltaY: 120 });
    expect(main.scrollBy).toHaveBeenCalledWith({ top: 120 });
    fireEvent.wheel(screen.getByText("Zakończ trening"), { deltaY: 3, deltaMode: 1 });
    expect(main.scrollBy).toHaveBeenLastCalledWith({ top: 48 });
    vi.mocked(main.scrollBy).mockClear();
    fireEvent.wheel(screen.getByText("treść"), { deltaY: 120 });
    fireEvent.wheel(screen.getByText("baner"), { deltaY: 120 });
    fireEvent.wheel(screen.getByText("Zakończ trening"), { deltaY: 120, ctrlKey: true });
    expect(main.scrollBy).not.toHaveBeenCalled();
  });
});
