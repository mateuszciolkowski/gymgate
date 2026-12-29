import { useEffect, useState } from "react";

const TICK_MS = 250;

/** The current time while something counts down to `endAt`; the caller computes what is left, so a stopped tab catches up by itself. */
export function useCountdownClock(endAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endAt === null) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [endAt]);
  return now;
}

/** A button inside the pill. */
export const chipButton = "gg-btn hit-44 min-w-11 h-9 px-2 rounded-full text-[13px] font-bold cursor-pointer num-tabular";
