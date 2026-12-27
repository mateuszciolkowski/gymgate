import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { BodyWeightDialog, useBodyWeight } from "@/features/bodyWeight";
import type { Workout } from "@/types/workout";
import { parseBodyWeights, weightOn } from "@/utils/bodyWeight";
import { deviceGoals, loadWeightTracking } from "@/utils/progressionStore";
import { summaryStats } from "@/utils/summaryStats";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { SummaryStatsCard } from "./SummaryStatsCard";

/** "Twoje osiągnięcia" (ADR 062), in Statystyki since ADR 112: the tiles the user picks, with the weight entry. */
export function AchievementsSection({ workouts }: { workouts: Workout[] }) {
  const { user } = useAuth();
  const { today, save } = useBodyWeight();
  const unit = useStatsUnit();
  const [weighing, setWeighing] = useState(false);
  const weightLog = useMemo(() => parseBodyWeights(user?.bodyWeights), [user?.bodyWeights]);
  const stats = useMemo(
    () => summaryStats(workouts, new Date(), { goals: user?.weeklyGoals ?? deviceGoals(), bodyWeights: weightLog, unit }),
    [workouts, user?.weeklyGoals, weightLog, unit],
  );
  return (
    <section data-testid="achievements">
      <div className="gg-section-label text-label font-bold mb-2.5" style={{ color: "var(--gg-text-sub)" }}>
        Twoje osiągnięcia
      </div>
      <SummaryStatsCard
        stats={stats}
        tracking={loadWeightTracking(weightLog.length > 0)}
        weightDue={!weightLog.some((e) => e.date === today)}
        onAddWeight={() => setWeighing(true)}
      />
      {weighing && (
        <BodyWeightDialog
          initialKg={weightOn(weightLog, today)?.kg ?? null}
          onClose={() => setWeighing(false)}
          onSave={(kg) => {
            setWeighing(false);
            save({ date: today, kg });
          }}
        />
      )}
    </section>
  );
}
