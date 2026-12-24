import { memo, useCallback, useRef, type ReactNode, type WheelEvent } from "react";
import { BOTTOM_BAR_SPACE, FORWARD_WHEEL_ATTR } from "./bottomBar";

interface MainLayoutProps {
  children: ReactNode;
  bottomBar?: ReactNode;
  topBanner?: ReactNode;
  drawer?: ReactNode;
}

const LINE_HEIGHT_PX = 16;

export const MainLayout = memo(function MainLayout({
  children,
  bottomBar,
  topBanner,
  drawer,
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

  return (
    <div
      className="flex items-center justify-center desk:p-6"
      style={{
        background: "var(--gg-bg)",
        overflow: "hidden",
        position: "fixed",
        inset: 0,
        // A phone held sideways: the notch side.
        paddingLeft: "env(safe-area-inset-left, 0px)",
        paddingRight: "env(safe-area-inset-right, 0px)",
      }}
    >
      <div
        className="w-full h-[100dvh] desk:h-[85vh] desk:max-h-[900px] desk:w-[430px] desk:rounded-[52px] desk:shadow-[0_40px_100px_rgba(0,0,0,0.65),0_0_0_10px_#181818,0_0_0_12px_#282828] relative overflow-hidden flex flex-col gg-texture"
        // `clip`, not only `hidden`: a hidden box still scrolls from focus() and scrollIntoView(), which pushed the whole
        // app up. A browser without `clip` keeps the class.
        style={{ backgroundColor: "var(--gg-bg)", overflow: "clip" }}
        onWheel={handleWheel}
      >
        {topBanner}
        <main
          ref={mainRef}
          className="flex-1 overflow-y-auto scrollbar-hide"
          style={{ overscrollBehavior: "none", paddingBottom: BOTTOM_BAR_SPACE, scrollPaddingBottom: BOTTOM_BAR_SPACE }}
        >
          {children}
        </main>

        {drawer}
        {bottomBar}
      </div>
    </div>
  );
});
