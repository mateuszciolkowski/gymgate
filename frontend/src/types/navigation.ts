export type TabType = "home" | "trainings" | "exercises" | "stats" | "plans" | "menu" | "clients";
/** The short screens of Ustawienia → "Trening" (ADR 139). */
export type SettingsPart = "hints" | "goal" | "gym";
export type Screen =
  | TabType
  | "add-exercise"
  | "edit-exercise"
  | "workout-detail"
  | "stats-exercise-detail"
  | "plan-form"
  | "plan-edit"
  | "account"
  | "admin"
  | "training-settings"
  | "body-weight"
  | "gym-weights"
  | "my-machines"
  | "knowledge"
  | "article";

export interface NavItem {
  id: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}
