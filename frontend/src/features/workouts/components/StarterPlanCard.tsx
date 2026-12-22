import { useState } from "react";
import { Button } from "@/components/ui";
import type { WorkoutPlan } from "@/types";
import { starterPlan, type StarterWho } from "@/utils/starterPlans";
import { planLabel } from "@/utils/workoutDates";

interface StarterPlanCardProps {
  plans: WorkoutPlan[];
  onStart: (plan: WorkoutPlan) => void;
  onEmptyWorkout: () => void;
}

const WHO: Array<[StarterWho, string]> = [
  ["men", "Mężczyzna"],
  ["women", "Kobieta"],
];

/** Empty trainings list (#209): pick men/women, then start the built-in FBW "Trening A"; or an empty workout. */
export function StarterPlanCard({ plans, onStart, onEmptyWorkout }: StarterPlanCardProps) {
  const [who, setWho] = useState<StarterWho | null>(null);
  const offered = WHO.filter(([w]) => starterPlan(plans, w));
  const chosen = who ? starterPlan(plans, who) : null;

  return (
    <div className="gg-card p-5 flex flex-col gap-3" style={{ background: "var(--gg-surface)", border: "var(--gg-card-border-width) solid var(--gg-border-med)", boxShadow: "var(--gg-card-shadow)" }} data-testid="starter-plan">
      <div>
        <h3 className="font-barlow font-extrabold text-[20px] m-0" style={{ color: "var(--gg-text)" }}>
          Zacznij z gotowego planu
        </h3>
        <p className="text-[13px] m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>
          {chosen
            ? `${planLabel(chosen)} · ${chosen.items.length} ćwiczeń, trening całego ciała. Cały plan zapisze się w Twoich planach.`
            : offered.length > 0
              ? "Trening całego ciała (FBW). Wybierz wersję planu."
              : "Gotowe plany pobiorą się po połączeniu z internetem. Możesz zacząć od pustego treningu."}
        </p>
      </div>
      {offered.length > 0 &&
        (chosen ? (
          <div className="flex gap-2">
            <Button variant="secondary" size="lg" onClick={() => setWho(null)}>
              Wróć
            </Button>
            <Button variant="primary" size="lg" fullWidth onClick={() => onStart(chosen)}>
              Rozpocznij
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {offered.map(([w, label]) => (
              <Button key={w} variant="secondary" size="lg" onClick={() => setWho(w)}>
                {label}
              </Button>
            ))}
          </div>
        ))}
      <Button variant="ghost" size="md" fullWidth onClick={onEmptyWorkout}>
        Pusty trening
      </Button>
    </div>
  );
}
