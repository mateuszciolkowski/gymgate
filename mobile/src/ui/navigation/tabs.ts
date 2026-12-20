import type { IconName } from "../icons";

export type TabId = "home" | "trainings" | "exercises" | "stats" | "plans" | "settings";

export const TAB_IDS: readonly TabId[] = ["home", "trainings", "exercises", "stats", "plans", "settings"];

export function isTabId(value: string | undefined): value is TabId {
  return (TAB_IDS as readonly (string | undefined)[]).includes(value);
}

/** Bottom bar: four labelled tabs, two on each side of the centre button (#248); Start first (ADR 056), Statystyki inside Treningi (ADR 057). */
export const BAR_TABS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Start", icon: "home" },
  { id: "trainings", label: "Historia", icon: "stats" },
  { id: "exercises", label: "Ćwiczenia", icon: "workouts" },
  { id: "plans", label: "Plany", icon: "plans" },
];

export const DRAWER_ITEMS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Start", icon: "home" },
  { id: "trainings", label: "Historia treningów", icon: "calendar" },
  { id: "exercises", label: "Ćwiczenia", icon: "workouts" },
  { id: "stats", label: "Statystyki", icon: "stats" },
  { id: "plans", label: "Plany treningowe", icon: "plans" },
  { id: "settings", label: "Ustawienia", icon: "settings" },
];
