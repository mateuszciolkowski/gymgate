import { useSyncExternalStore } from "react";
import type { CoachNotice } from "@/domain/coachNotice";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";

const IS_COACH_KEY = "gymgate_is_coach";

/** The last answer of the server, forgotten at logout: whether "Podopieczni" shows in the menu, and the card on Start. */
// Kept on the device, so the menu opens complete instead of growing a row when the answer comes (#504). Read on first use:
// the device store is set after this module loads.
let isCoach: boolean | null = null;
const readIsCoach = () => (isCoach ??= loadDeviceValue(IS_COACH_KEY) === "1");
let news: { notices: CoachNotice[]; accept: () => void } = { notices: [], accept: () => undefined };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export function setIsCoach(value: boolean): void {
  if (value === readIsCoach()) return;
  isCoach = value;
  saveDeviceValue(IS_COACH_KEY, value ? "1" : "");
  tell();
}
export function setCoachNews(notices: CoachNotice[], accept: () => void = () => undefined): void {
  if (notices.length === 0 && news.notices.length === 0) return;
  news = { notices, accept };
  tell();
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useIsCoach = (): boolean => useSyncExternalStore(subscribe, readIsCoach);
export const useCoachNotices = () => useSyncExternalStore(subscribe, () => news);
