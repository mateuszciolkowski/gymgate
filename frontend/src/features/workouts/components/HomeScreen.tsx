import { memo, type ReactNode, useMemo, useReducer, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { LiftedFact } from "@/components/lifted/LiftedFact";
import { Button, Modal } from "@/components/ui";
import { BodyWeightDialog, useBodyWeight } from "@/features/bodyWeight";
import { ArticleCard } from "@/features/knowledge";
import type { Exercise, WorkoutPlan } from "@/types";
import { parseBodyWeights, weightOn } from "@/utils/bodyWeight";
import { liftedFact } from "@/utils/liftedKg";
import { dipNote, homeHints, quickStartPlans } from "@/utils/homeHints";
import { formatNumber } from "@/utils/numberFormat";
import { exercisesWord } from "@/utils/plural";
import { setupDue, setupStorageKey } from "@/utils/firstSetup";
import { loadDeviceFlag, loadProgressionSettings, loadWeightStep, loadWeightTracking, saveDeviceFlag } from "@/utils/progressionStore";
import { loadWeightUnit, useStatsUnit } from "@/utils/weightUnitStore";
import { timeToRead } from "@/utils/articles";
import { activeGroup, dayTitle, otherDays, recommendedDayId } from "@/utils/planDays";
import { otherWorkouts } from "@/utils/planShelf";
import { mainWorkouts, planLabel, trainedToday } from "@/utils/workoutDates";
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
  /** The Ćwiczenia tab, for someone who has not trained yet. */
  onOpenExercises: () => void;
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
 * plan survey (ADR 100) or the favourite plans, and the first steps of a new user; then "Luźny trening" (ADR 130), a note on a
 * drop, and tiles (ADR 152): the plan's other days, the hints from the user's own data, a fun fact (ADR 120), today's
 * weight when missing, the articles. One article (ADR 112) only when nobody is about to train. The app's HomeScreen shows the same.
 */
export const HomeScreen = memo(function HomeScreen({ onSelectWorkout, onNewWorkout, onStartPlan, onChoosePlan, onOpenPlans, onOpenArticle, onOpenKnowledge, onOpenExercises, coachNews }: HomeScreenProps) {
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
  const hints = useMemo(() => {
    const settings = loadProgressionSettings();
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weightLog, today)?.kg ?? null) : null;
    return homeHints(workouts, new Date(), nextPlan, settings, loadWeightStep(), bodyKg, loadWeightUnit, homeGym);
  }, [workouts, nextPlan, tracking, weightLog, today, homeGym]);
  const dip = useMemo(() => dipNote(workouts, new Date(), homeGym), [workouts, homeGym]);

  const hasFact = useMemo(() => liftedFact(workouts, new Date()) !== null, [workouts]);
  const [showing, setShowing] = useState<"days" | "hints" | null>(null);

  if (isLoading) return null;

  const main = mainWorkouts(workouts, active?.days ?? []);
  const doneToday = !draft && trainedToday(main);
  const lastDone = doneToday ? main.filter((w) => w.status === "COMPLETED").reduce((a, b) => (b.workoutDate > a.workoutDate ? b : a)) : null;
  // Before today's workout (ADR 152): the other days and the hints wait behind their tiles.
  const before = !draft && !doneToday;
  const others = active && before && recommendedId ? otherDays(active, workouts) : [];
  const reading = !draft && timeToRead(main, active ? active.days.filter((d) => !d.dayOptional).length : null);
  const tiles = [
    lastDone && <StartTile key="done" testId="tile-done" icon="dumbbell" label="Dzisiejszy trening" text="Zobacz, jak poszło" onClick={() => onSelectWorkout(lastDone.id)} />,
    others.length > 0 && <StartTile key="days" testId="tile-days" icon="dumbbell" label="Inny dzień planu" text={others.length === 1 ? dayTitle(others[0]!) : `${others.length} do wyboru`} onClick={() => setShowing("days")} />,
    before && hints.length > 0 && <StartTile key="hints" testId="tile-hints" icon="trendUp" label="Podpowiedź" text={hints[0]!.title} onClick={() => setShowing("hints")} />,
    !draft && hasFact && <LiftedFact key="fact" workouts={workouts} unit={statsUnit} />,
    tracking && !weightLog.some((e) => e.date === today) && <StartTile key="weight" testId="weight-due" icon="scale" label={lastKg ? `Ostatnio ${formatNumber(lastKg)} kg` : "Waga"} text="Dodaj dzisiejszą wagę" onClick={() => setWeighing(true)} />,
    workouts.length === 0 && <StartTile key="exercises" testId="tile-exercises" icon="dumbbell" label="Ćwiczenia" text="Zobacz, jak je robić" onClick={onOpenExercises} />,
    <StartTile key="knowledge" testId="tile-knowledge" icon="book" label="Wiedza" text="Wszystkie artykuły" onClick={onOpenKnowledge} />,
  ].filter(Boolean);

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
          {active && nextPlan && (
            <p className="text-[13px] m-0 mt-1" style={{ color: "var(--gg-text-muted)" }}>
              Następnym razem: {dayTitle(nextPlan)}
            </p>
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
          <TodayPlan group={active} workouts={workouts} exercises={exercises ?? NO_EXERCISES} todayOnly onStart={onStartPlan} />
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

      {!draft && !choosing && <ExtraWorkouts rows={extraRows} onStart={onStartPlan} />}

      </div>

      <div className="gg-stagger-col">
      {dip && (
        <div data-testid="dip-note" className="flex items-start gap-3 rounded-2xl px-4 py-3.5 mb-5" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-strong)", color: "var(--gg-text)" }}>
          <svg className="gg-icon shrink-0 mt-0.5" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7l6.5 6.5 4-4L21 17" />
            <path d="M15 17h6v-6" />
          </svg>
          <div className="min-w-0">
            <div className="text-[14px] font-bold">{dip.title}</div>
            <div className="text-[13px] leading-5 mt-0.5">{dip.detail}</div>
          </div>
        </div>
      )}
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
        {tiles.slice(0, 2)}
        {reading && <ArticleCard onOpen={onOpenArticle} />}
        {tiles.slice(2)}
      </div>
      {active && (
        <Modal isOpen={showing === "days"} onClose={() => setShowing(null)} title="Inny dzień planu" subtitle="Stuknięcie zaczyna trening" maxWidth="sm">
          <OtherDays
            group={active}
            workouts={workouts}
            onStart={(day) => {
              setShowing(null);
              onStartPlan(day);
            }}
          />
        </Modal>
      )}
      <Modal isOpen={showing === "hints"} onClose={() => setShowing(null)} title="Podpowiedzi" subtitle={active && nextPlan ? dayTitle(nextPlan) : undefined} maxWidth="sm">
        <div className="flex flex-col gap-4" data-testid="home-hints">
          {hints.map((h) => (
            <div key={h.kind}>
              <div className="text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>{h.title}</div>
              <div className="text-[13px] leading-5 mt-0.5" style={{ color: "var(--gg-text-sub)" }}>{h.detail}</div>
            </div>
          ))}
        </div>
      </Modal>
      </div>
      </div>
    </div>
  );
});
