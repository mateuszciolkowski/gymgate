export type TabType = "home" | "trainings" | "exercises" | "stats" | "plans" | "menu" | "clients";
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
  | "knowledge"
  | "article";

export interface NavItem {
  id: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}
