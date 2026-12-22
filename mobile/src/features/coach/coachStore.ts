import { useSyncExternalStore } from "react";
import type { CoachNotice } from "@/domain/coachNotice";

/** The last answer of the server, forgotten at logout: whether "Podopieczni" shows in the menu, and the card on Start. */
let isCoach = false;
let news: { notices: CoachNotice[]; accept: () => void } = { notices: [], accept: () => undefined };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export function setIsCoach(value: boolean): void {
  if (value === isCoach) return;
  isCoach = value;
  tell();
}
export function setCoachNews(notices: CoachNotice[], accept: () => void = () => undefined): void {
  if (notices.length === 0 && news.notices.length === 0) return;
  news = { notices, accept };
  tell();
}

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useIsCoach = (): boolean => useSyncExternalStore(subscribe, () => isCoach);
export const useCoachNotices = () => useSyncExternalStore(subscribe, () => news);
