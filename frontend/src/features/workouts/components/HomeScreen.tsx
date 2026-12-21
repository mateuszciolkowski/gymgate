import { memo, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { Button } from "@/components/ui";
import { BodyWeightDialog, useBodyWeight } from "@/features/bodyWeight";
import type { WorkoutPlan } from "@/types";
import { parseBodyWeights, weightOn } from "@/utils/bodyWeight";
import { dipNote, homeHints, quickStartPlans } from "@/utils/homeHints";
import { exercisesWord } from "@/utils/plural";
import { deviceGoals, loadProgressionSettings, loadWeightStep, loadWeightTracking } from "@/utils/progressionStore";
import { summaryStats } from "@/utils/summaryStats";
import { activeGroup, dayTitle, recommendedDayId, startDays } from "@/utils/planDays";
import { planLabel } from "@/utils/workoutDates";
import { StarterPlanCard } from "./StarterPlanCard";
import { SummaryStatsCard } from "./SummaryStatsCard";
import { DraftWorkoutCard } from "./TrainingsScreen";

interface HomeScreenProps {
  onSelectWorkout: (workoutId: string) => void;
  /** Opens the new-workout sheet (the "Trenuj" flow). */
  onNewWorkout: () => void;
  onStartPlan: (plan: WorkoutPlan) => void;
  /** The Plany tab, where a plan is set as active. */
  onOpenPlans: () => void;
}

const sectionLabel = "gg-section-label text-label font-bold mb-2.5";

/** One plan (or day) to start with one tap. `quiet`: another row is the recommended one, so its "Zacznij" stands out alone (ADR 073). */
function StartRow({ plan, title, recommended, extra, quiet, onStart }: { plan: WorkoutPlan; title: string; recommended?: boolean; extra?: boolean; quiet?: boolean; onStart: (plan: WorkoutPlan) => void }) {
  return (
    <button
      type="button"
      onClick={() => onStart(plan)}
      className="gg-card gg-look-card w-full min-h-14 p-4 flex items-center justify-between gap-3 text-left cursor-pointer transition-transform active:scale-[0.99]"
    >
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="font-barlow font-bold text-[16px] truncate" style={{ color: "var(--gg-text)" }}>
            {title}
          </span>
          {recommended && (
            <span data-testid="home-recommended" className="gg-chip shrink-0 text-label font-bold px-2 py-0.5 rounded-full" style={{ color: "var(--gg-a1)" }}>
              Zalecany dziś
            </span>
          )}
          {extra && (
            <span data-testid={`home-extra-${plan.id}`} className="gg-chip shrink-0 text-label font-bold px-2 py-0.5 rounded-full" style={{ color: "var(--gg-text-muted)" }}>
              Dodatkowy
            </span>
          )}
        </span>
        <span className="block text-[12px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>
          {plan.items.length} {exercisesWord(plan.items.length)}
        </span>
      </span>
      <span className="shrink-0 px-3 py-1.5 rounded-xl font-bold text-[12px]" style={quiet ? { background: "var(--gg-surface2)", color: "var(--gg-text)" } : { background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }}>
        Zacznij
      </span>
    </button>
  );
}

/**
 * Start tab (#404, ADR 056), the first screen after opening the app: the summary card, today's weight when it is
 * missing, the workout in progress or a one-tap start (favourite plans, next in rotation first, and an empty workout),
 * and up to two quiet hints from the user's own data. The app's HomeScreen shows the same.
 * With an active plan (ADR 067) its days replace the favourites, the next one marked "Zalecany dziś".
 */
export const HomeScreen = memo(function HomeScreen({ onSelectWorkout, onNewWorkout, onStartPlan, onOpenPlans }: HomeScreenProps) {
  const { workouts, plans, isLoading } = useData();
  const { user } = useAuth();
  const { today, save: saveWeight } = useBodyWeight();
  const [weighing, setWeighing] = useState(false);
  const weightLog = useMemo(() => parseBodyWeights(user?.bodyWeights), [user?.bodyWeights]);
  const tracking = loadWeightTracking(weightLog.length > 0);
  const stats = useMemo(
    () => summaryStats(workouts, new Date(), { goals: user?.weeklyGoals ?? deviceGoals(), bodyWeights: weightLog }),
    [workouts, user?.weeklyGoals, weightLog],
  );
  const draft = workouts.find((w) => w.status === "DRAFT");
  const quick = useMemo(() => quickStartPlans(plans, workouts, user?.id), [plans, workouts, user?.id]);
  const active = useMemo(
    () => activeGroup(plans.filter((p) => p.creatorUserId === user?.id), user?.activePlanKey),
    [plans, user?.id, user?.activePlanKey],
  );
  const recommendedId = useMemo(() => (active ? recommendedDayId(active.days, workouts) : null), [active, workouts]);
  const nextPlan = active ? (active.days.find((d) => d.id === recommendedId) ?? null) : (quick[0] ?? null);
  const hints = useMemo(() => {
    const settings = loadProgressionSettings();
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weightLog, today)?.kg ?? null) : null;
    return homeHints(workouts, new Date(), nextPlan, settings, loadWeightStep(), bodyKg);
  }, [workouts, nextPlan, tracking, weightLog, today]);
  const dip = useMemo(() => dipNote(workouts, new Date()), [workouts]);

  if (isLoading) return null;

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <h1 className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none mb-4" style={{ color: "var(--gg-text)" }}>
        Start
      </h1>

      <section data-testid="achievements">
        <div className={sectionLabel} style={{ color: "var(--gg-text-sub)" }}>
          Twoje osiągnięcia
        </div>
        <SummaryStatsCard
          stats={stats}
          tracking={tracking}
          weightDue={!weightLog.some((e) => e.date === today)}
          onAddWeight={() => setWeighing(true)}
        />
        {dip && (
          <div
            data-testid="dip-note"
            className="rounded-2xl px-4 py-3 -mt-2 mb-5"
            style={{ background: "color-mix(in srgb, var(--gg-error) 12%, transparent)", border: "1px solid color-mix(in srgb, var(--gg-error) 40%, transparent)" }}
          >
            <div className="text-[14px] font-semibold" style={{ color: "var(--gg-error)" }}>
              {dip.title}
            </div>
            <div className="text-[12px] mt-0.5" style={{ color: "var(--gg-text-sub)" }}>
              {dip.detail}
            </div>
          </div>
        )}
      </section>
      {weighing && (
        <BodyWeightDialog
          initialKg={weightOn(weightLog, today)?.kg ?? null}
          onClose={() => setWeighing(false)}
          onSave={(kg) => {
            setWeighing(false);
            saveWeight({ date: today, kg });
          }}
        />
      )}

      {draft ? (
        <section className="mb-6">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="gg-section-label text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>
              Trening w toku
            </span>
          </div>
          <DraftWorkoutCard workout={draft} onClick={() => onSelectWorkout(draft.id)} />
        </section>
      ) : active ? (
        <section className="mb-6" data-testid="active-plan">
          {/* "Szybki trening" names the section; the active plan's name is the quiet part (owner, 21.12.2026). */}
          <div className={sectionLabel} style={{ color: "var(--gg-text-sub)" }}>
            Szybki trening
            <span className="font-normal" style={{ color: "var(--gg-text-muted)" }}> · {active.name}</span>
          </div>
          <div className="flex flex-col gap-2.5">
            {/* Extra days (ADR 070) after the regular ones. */}
            {startDays(active.days).map((day) => (
              <StartRow key={day.id} plan={day} title={dayTitle(day)} recommended={day.id === recommendedId} extra={!!day.dayOptional} quiet={recommendedId !== null && day.id !== recommendedId} onStart={onStartPlan} />
            ))}
          </div>
        </section>
      ) : workouts.length === 0 ? (
        <div className="mb-6">
          <StarterPlanCard plans={plans} onStart={onStartPlan} onEmptyWorkout={onNewWorkout} />
        </div>
      ) : (
        <>
          <div className="gg-card gg-look-card p-4 mb-6 flex items-center justify-between gap-3" data-testid="active-plan-hint">
            <p className="text-[13px] m-0" style={{ color: "var(--gg-text-sub)" }}>
              Ustaw plan jako aktywny, a tu zobaczysz jego dni.
            </p>
            <Button variant="secondary" size="sm" className="hit-44 shrink-0" onClick={onOpenPlans}>
              Wybierz plan
            </Button>
          </div>
          {quick.length > 0 && (
            <section className="mb-6" data-testid="quick-start">
              <div className={sectionLabel} style={{ color: "var(--gg-text-sub)" }}>
                Zacznij trening
              </div>
              <div className="flex flex-col gap-2.5">
                {quick.map((plan) => (
                  <StartRow key={plan.id} plan={plan} title={planLabel(plan)} onStart={onStartPlan} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {hints.length > 0 && (
        <section className="flex flex-col gap-2" data-testid="home-hints">
          <div className={sectionLabel} style={{ color: "var(--gg-text-sub)", marginBottom: 0 }}>
            Podpowiedzi
            {active && nextPlan && <span className="font-normal" style={{ color: "var(--gg-text-muted)" }}> · {dayTitle(nextPlan)}</span>}
          </div>
          {hints.map((h) => (
            <div key={h.kind} className="rounded-2xl px-4 py-3" style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}>
              <div className="text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>
                {h.title}
              </div>
              <div className="text-[12px] mt-0.5" style={{ color: "var(--gg-text-sub)" }}>
                {h.detail}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
});
