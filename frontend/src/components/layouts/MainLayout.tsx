import { memo, useCallback, useRef, type CSSProperties, type ReactNode, type WheelEvent } from "react";
import { BOTTOM_BAR_GAP, BOTTOM_BAR_SPACE, FORWARD_WHEEL_ATTR } from "./bottomBar";

interface MainLayoutProps {
  children: ReactNode;
  bottomBar?: ReactNode;
  topBanner?: ReactNode;
  drawer?: ReactNode;
  /** Computer (ADR 095): the menu that stands beside the content in place of the drawer and the tab bar. */
  sidebar?: ReactNode;
  /** A bar floats over the end of the content, which then keeps room for it. */
  floatingBar?: boolean;
}

const LINE_HEIGHT_PX = 16;

export const MainLayout = memo(function MainLayout({
  children,
  bottomBar,
  topBanner,
  drawer,
  sidebar,
  floatingBar = true,
}: MainLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);

  // The bottom bars are positioned against the frame, so the browser does not chain a wheel over them to <main>: on a
  // short desktop window a good part of the screen did not scroll (#345). Forward it by hand.
  const handleWheel = useCallback((e: WheelEvent<HTMLDivElement>) => {
    const main = mainRef.current;
    if (!main || e.ctrlKey || !(e.target instanceof Element) || !e.target.closest(`[${FORWARD_WHEEL_ATTR}]`)) return;
    const scale = e.deltaMode === 1 ? LINE_HEIGHT_PX : e.deltaMode === 2 ? main.clientHeight : 1;
    main.scrollBy({ top: e.deltaY * scale });
  }, []);

  const room = floatingBar ? BOTTOM_BAR_SPACE : 0;

  return (
    <div
      className="flex"
      style={{
        background: "var(--gg-bg)",
        overflow: "hidden",
        position: "fixed",
        inset: 0,
        // A phone held sideways: the notch side.
        paddingLeft: "env(safe-area-inset-left, 0px)",
        paddingRight: "env(safe-area-inset-right, 0px)",
        "--gg-bar-gap": BOTTOM_BAR_GAP,
      } as CSSProperties}
    >
      {sidebar}
      <div
        className="flex-1 min-w-0 h-[100dvh] relative overflow-hidden flex flex-col gg-texture"
        // `clip`, not only `hidden`: a hidden box still scrolls from focus() and scrollIntoView(), which pushed the whole
        // app up. A browser without `clip` keeps the class.
        style={{ backgroundColor: "var(--gg-bg)", overflow: "clip" }}
        onWheel={handleWheel}
      >
        {topBanner}
        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto ${sidebar ? "gg-scroll" : "scrollbar-hide"}`}
          style={{ overscrollBehavior: "none", paddingBottom: room, scrollPaddingBottom: room }}
        >
          {children}
        </main>

        {drawer}
        {bottomBar}
      </div>
    </div>
  );
});
