import { useEffect, useRef } from "react";
import { addBackLayer, BACK_LEVEL } from "@/utils/backStack";

/** While `active`, the browser's "back" calls `onBack` instead of leaving the app (ADR 077). */
export function useBackLayer(active: boolean, onBack: () => void, level: keyof typeof BACK_LEVEL): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => (active ? addBackLayer(BACK_LEVEL[level], () => latest.current()) : undefined), [active, level]);
}
