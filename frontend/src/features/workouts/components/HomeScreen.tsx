import { memo, type ReactNode, useMemo, useReducer, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { Button, Modal } from "@/components/ui";
import { BodyWeightDialog, useBodyWeight } from "@/features/bodyWeight";
import { ArticleCard } from "@/features/knowledge";
import type { Exercise, WorkoutPlan } from "@/types";
import { parseBodyWeights, weightOn } from "@/utils/bodyWeight";
import { coachFirst, waitingTips } from "@/utils/coachTip";
import { dayCards, weekTile } from "@/utils/dayCard";
import { fmtDuration } from "@/utils/formatDuration";
import { quickStartPlans } from "@/utils/homeHints";
import { formatNumber } from "@/utils/numberFormat";
import { exercisesWord, setsWord } from "@/utils/plural";
import { setupDue, setupStorageKey } from "@/utils/firstSetup";
import { deviceGoals, loadDeviceFlag, loadProgressionSettings, loadWeightStep, loadWeightTracking, saveDeviceFlag } from "@/utils/progressionStore";
import { loadWeightUnit, useStatsUnit } from "@/utils/weightUnitStore";
import { activeGroup, dayTitle, recommendedDayId } from "@/utils/planDays";
import { otherWorkouts } from "@/utils/planShelf";
import { mainWorkouts, planLabel, trainedToday } from "@/utils/workoutDates";
import { useRecordPlace } from "@/utils/recordPlaceStore";
import { DayCard } from "./DayCard";
import { FirstSetupCard } from "./FirstSetupCard";
import { planMatchSkipKey } from "@/utils/planMatch";
import { PlanMatchCard } from "./PlanMatchCard";
import { ExtraWorkouts } from "./OtherWorkouts";
import { StartTile } from "./StartTile";
import { OtherDays, TodayPlan } from "./TodayPlan";
import { DraftWorkoutCard } from "./TrainingsScreen";

interface HomeScreenProps {
  onSelectWorkout: (workoutId: string) => void;
  /** Opens the new-workout sheet (the "Trenuj" flow). */
  onNewWorkout: () => void;
  onStartPlan: (plan: WorkoutPlan) => void;
  /** Saves a built-in plan as the user's own, active one (ADR 100); false when it failed. */
  onChoosePlan: (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => Promise<boolean>;
  /** The Plany tab, where a plan is set as active. */
  onOpenPlans: () => void;
  /** An article of the knowledge base (ADR 112), and the list of all of them. */
  onOpenArticle: (id: string) => void;
  onOpenKnowledge: () => void;
  /** The history of an exercise, from the card of the day. */
  onOpenExercise: (id: string) => void;
  /** The Statystyki view, from the tile of the week. */
  onOpenStats: () => void;
  /** "Twój plan się zmienił" (ADR 079). */
  coachNews?: ReactNode;
}

const NO_EXERCISES: Exercise[] = [];

const sectionLabel = "gg-section-label text-label font-bold mb-2.5";

/** One favourite plan to start with one tap. */
function StartRow({ plan, title, onStart }: { plan: WorkoutPlan; title: string; onStart: (plan: WorkoutPlan) => void }) {
  return (
    <button
      type="button"
      onClick={() => onStart(plan)}
      className="gg-card gg-look-card w-full min-h-14 p-4 flex items-center justify-between gap-3 text-left cursor-pointer transition-transform active:scale-[0.99]"
    >
      <span className="min-w-0">
        <span className="block font-barlow font-bold text-[16px] truncate" style={{ color: "var(--gg-text)" }}>
          {title}
        </span>
        <span className="block text-[12px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>
          {plan.items.length} {exercisesWord(plan.items.length)}
        </span>
      </span>
      <span className="shrink-0 px-3 py-1.5 rounded-xl font-bold text-[12px]" style={{ background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }}>
        Zacznij
      </span>
    </button>
  );
}

/**
 * Start tab (#404, ADR 056), the first screen after opening the app: what to do now comes first (ADR 076), i.e. the
 * workout in progress, "Trening zrobiony" after a workout today (ADR 098), today's day of the active plan (ADR 067), the
 * plan survey (ADR 100) or the favourite plans, and the first steps of a new user. Under it the cards of the day (ADR 172),
 * two tiles (the week and one article), today's weight when missing, and "Luźny trening" (ADR 130). The app's HomeScreen shows the same.
 */
export const HomeScreen = memo(function HomeScreen({ onSelectWorkout, onNewWorkout, onStartPlan, onChoosePlan, onOpenPlans, onOpenArticle, onOpenKnowledge, onOpenExercise, onOpenStats, coachNews }: HomeScreenProps) {
  const { workouts, plans, exercises, isLoading } = useData();
  const { user } = useAuth();
  const { today, save: saveWeight } = useBodyWeight();
  const [weighing, setWeighing] = useState(false);
  const statsUnit = useStatsUnit();
  const weightLog = useMemo(() => parseBodyWeights(user?.bodyWeights), [user?.bodyWeights]);
  const tracking = loadWeightTracking(weightLog.length > 0);
  const lastKg = weightOn(weightLog, today)?.kg ?? null;
  const draft = workouts.find((w) => w.status === "DRAFT");
  const quick = useMemo(() => quickStartPlans(plans, workouts, user?.id), [plans, workouts, user?.id]);
  const ownPlans = useMemo(() => plans.filter((p) => p.creatorUserId === user?.id), [plans, user?.id]);
  // The plan is saved day by day: the survey stays until all of it is there, also after a failure, so it can be tried again.
  const [choosing, setChoosing] = useState<"saving" | "failed" | null>(null);
  const choosePlan = async (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    setChoosing("saving");
    setChoosing((await onChoosePlan(firstDay, fitted)) ? null : "failed");
  };
  const active = useMemo(
    () => activeGroup(ownPlans, user?.activePlanKey),
    [ownPlans, user?.activePlanKey],
  );
  const extraRows = useMemo(() => (active ? otherWorkouts(ownPlans, active.key, workouts) : []), [ownPlans, active, workouts]);
  // An answer kept on the device changes what Start shows.
  const [, flagSaved] = useReducer((n: number) => n + 1, 0);
  const skipKey = planMatchSkipKey(user?.id ?? "");
  const setupKey = setupStorageKey(user?.id ?? "");
  const recommendedId = useMemo(() => (active ? recommendedDayId(active.days, workouts) : null), [active, workouts]);
  const nextPlan = active ? (active.days.find((d) => d.id === recommendedId) ?? null) : (quick[0] ?? null);
  const homeGym = user?.defaultGymId ?? null;
  const place = useRecordPlace(workouts);
  const goals = useMemo(() => user?.weeklyGoals ?? deviceGoals(), [user?.weeklyGoals]);
  const main = mainWorkouts(workouts, active?.days ?? []);
  const doneToday = !draft && trainedToday(main);
  const cards = useMemo(() => {
    // Start promises nothing else than what the coach asks for (ADR 177).
    const settings = coachFirst(loadProgressionSettings(), waitingTips(user?.coachTips, workouts));
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weightLog, today)?.kg ?? null) : null;
    return dayCards({ workouts, now: new Date(), plan: nextPlan, doneToday, settings, step: loadWeightStep(), bodyKg, unitOf: loadWeightUnit, defaultGymId: homeGym, place, goals });
  }, [workouts, nextPlan, doneToday, tracking, weightLog, today, homeGym, place, goals, user?.coachTips]);
  const [showingDays, setShowingDays] = useState(false);

  if (isLoading) return null;

  const lastDone = doneToday ? main.filter((w) => w.status === "COMPLETED").reduce((a, b) => (b.workoutDate > a.workoutDate ? b : a)) : null;
  const doneSets = lastDone?.items.reduce((n, i) => n + i.sets.length, 0) ?? 0;
  const planDays = active?.days.filter((d) => !d.dayOptional).length ?? 0;
  const week = weekTile(workouts, new Date(), goals, planDays);
  // An extra workout fills the week's tile, but the plan's own day still waits (ADR 130).
  const planWeek = weekTile(main, new Date(), goals, planDays);

  return (
    <div className="px-5 pt-6 pb-28 screen-enter gg-stagger max-w-2xl mx-auto wide:max-w-[1120px] wide:px-8 wide:pb-10">
      <h1 className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none mb-4" style={{ color: "var(--gg-text)" }}>
        Start
      </h1>

      {coachNews}

      <div className="gg-stagger-row wide:grid wide:grid-cols-[1.15fr_1fr] wide:gap-8 wide:items-start">
      <div className="gg-stagger-col">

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
      ) : doneToday ? (
        <section className="gg-card gg-look-card p-4 mb-6" data-testid="done-today">
          <div className="text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>Dzisiejszy trening</div>
          <h2 className="font-barlow font-extrabold text-[22px] leading-tight m-0" style={{ color: "var(--gg-text)" }}>
            Zrobiony
          </h2>
          {lastDone && (
            <p className="text-[13px] m-0 mt-1 num-tabular" style={{ color: "var(--gg-text-muted)" }}>
              {[lastDone.workoutName, lastDone.durationSeconds && fmtDuration(lastDone.durationSeconds), `${doneSets} ${setsWord(doneSets)}`].filter(Boolean).join(" · ")}
            </p>
          )}
          {active && nextPlan && (
            <p className="text-[13px] m-0" style={{ color: "var(--gg-text-muted)" }}>
              Następnym razem: {dayTitle(nextPlan)}
            </p>
          )}
          {lastDone && (
            <button type="button" className="hit-44 min-h-9 mt-1 p-0 border-0 bg-transparent cursor-pointer text-[13px] font-bold" style={{ color: "var(--gg-a2)" }} onClick={() => onSelectWorkout(lastDone.id)}>
              Zobacz, jak poszło
            </button>
          )}
        </section>
      ) : !choosing && setupDue({ hasPlan: !!active, workouts: workouts.length, answered: loadDeviceFlag(setupKey) }) ? (
        <div className="mb-6">
          <FirstSetupCard
            onDone={() => {
              saveDeviceFlag(setupKey);
              flagSaved();
            }}
          />
        </div>
      ) : active && !choosing ? (
        <section className="mb-6" data-testid="active-plan">
          <TodayPlan group={active} workouts={workouts} exercises={exercises ?? NO_EXERCISES} label={cards[0]?.kind === "break" ? "Dobrze, że jesteś" : planWeek.done >= planWeek.goal ? "Następny trening" : undefined} onOthers={() => setShowingDays(true)} onStart={onStartPlan} />
        </section>
      ) : ownPlans.length === 0 || choosing ? (
        !loadDeviceFlag(skipKey) && <div className="mb-6">
          <PlanMatchCard plans={plans} exercises={exercises} busy={choosing === "saving"} onChoose={(day, fitted) => void choosePlan(day, fitted)} onOpenPlans={onOpenPlans} onEmptyWorkout={onNewWorkout} onDismiss={() => {
            saveDeviceFlag(skipKey);
            flagSaved();
          }} />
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

      </div>

      <div className="gg-stagger-col wide:row-span-2">
      {!choosing && cards.map((card, i) => <DayCard key={i} card={card} now={new Date()} unit={statsUnit} onOpenExercise={onOpenExercise} onOpenStats={onOpenStats} />)}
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

      <div className="flex flex-wrap gap-2.5 mb-5" data-testid="start-tiles">
        <StartTile testId="tile-week" label="Ten tydzień" text={week.text} onClick={onOpenStats}>
          <span className="flex gap-1.5 w-full" aria-hidden="true">
            {Array.from({ length: week.goal }, (_, i) => <span key={i} className="flex-1 h-2 rounded-full" style={{ background: i < week.done ? "var(--gg-a1)" : "var(--gg-surface3)" }} />)}
          </span>
        </StartTile>
        <ArticleCard onOpen={onOpenArticle} onOpenAll={onOpenKnowledge} listOnly={!!draft} />
        {tracking && !weightLog.some((e) => e.date === today) && <StartTile testId="weight-due" icon="scale" label={lastKg ? `Ostatnio ${formatNumber(lastKg)} kg` : "Waga"} text="Dodaj dzisiejszą wagę" onClick={() => setWeighing(true)} />}
      </div>
      </div>
      {!draft && !choosing && <ExtraWorkouts rows={extraRows} onStart={onStartPlan} />}
      {active && (
        <Modal isOpen={showingDays} onClose={() => setShowingDays(false)} title="Inny dzień planu" subtitle="Stuknięcie zaczyna trening" maxWidth="sm">
          <OtherDays
            group={active}
            workouts={workouts}
            onStart={(day) => {
              setShowingDays(false);
              onStartPlan(day);
            }}
          />
        </Modal>
      )}
      </div>
    </div>
  );
});
