import { useSyncExternalStore } from "react";

/** Whether "Podopieczni" shows in the menu: the last answer of the server, forgotten at logout. */
let isCoach = false;
const listeners = new Set<() => void>();

export function setIsCoach(value: boolean): void {
  if (value === isCoach) return;
  isCoach = value;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useIsCoach = (): boolean => useSyncExternalStore(subscribe, () => isCoach);
