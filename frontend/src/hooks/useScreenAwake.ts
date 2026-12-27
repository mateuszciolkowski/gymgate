import { useEffect } from "react";

/** Keeps the screen on while `active` (#586). The browser drops the lock when the page is hidden, so it is asked for again on return. */
export function useScreenAwake(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (done) void got.release();
        else lock = got;
      } catch {
        // Refused, e.g. in battery saver: the screen turns off as usual.
      }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [active]);
}
