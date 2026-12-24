import { useSyncExternalStore } from "react";
import type { CoachNotice } from "@/domain/coachNotice";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";

/** Whether "Podopieczni" shows in the menu: the last answer of the server, on the device so the menu does not grow after every start (#504). */
const IS_COACH_KEY = "gymgate_is_coach";
const loadIsCoach = (): boolean => loadDeviceValue(IS_COACH_KEY) === "1";
/** The card on Start; both are forgotten at logout. */
let news: { notices: CoachNotice[]; accept: () => void } = { notices: [], accept: () => undefined };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export function setIsCoach(value: boolean): void {
  if (value === loadIsCoach()) return;
  saveDeviceValue(IS_COACH_KEY, value ? "1" : "0");
  tell();
}
export function setCoachNews(notices: CoachNotice[], accept: () => void = () => undefined): void {
  if (notices.length === 0 && news.notices.length === 0) return;
  news = { notices, accept };
  tell();
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useIsCoach = (): boolean => useSyncExternalStore(subscribe, loadIsCoach);
export const useCoachNotices = () => useSyncExternalStore(subscribe, () => news);
