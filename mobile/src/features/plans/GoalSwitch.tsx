import { Switch } from "@/ui";

interface GoalSwitchProps {
  outsideGoal: boolean;
  onChange: (outsideGoal: boolean) => void;
  /** The plan is the active one: switched off, the user's main plan fills no week, so say it. */
  active?: boolean;
}

/** "Licz do celu tygodnia" of a plan (ADR 125), in its "⋯" menu and in "Dodaj do moich planów" (PWA GoalSwitch). */
export function GoalSwitch({ outsideGoal, onChange, active = false }: GoalSwitchProps) {
  return (
    <Switch
      testID="plan-goal"
      checked={!outsideGoal}
      onChange={(on) => onChange(!on)}
      label="Licz do celu tygodnia"
      description={
        !outsideGoal
          ? "Nowe treningi z tego planu zaliczają tydzień."
          : active
            ? "To Twój aktywny plan, a nowe treningi z niego nie zaliczą tygodnia."
            : "Nowe treningi z tego planu nie zaliczają tygodnia."
      }
    />
  );
}
