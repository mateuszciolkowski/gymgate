import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { GymField } from "@/features/gyms/GymField";
import { useGyms, type GymChoice } from "@/utils/gyms";
import { Button, FormField, Invite, Modal, TextField } from "@/components/ui";
import type { WorkoutPlan } from "@/types";
import { activeGroup } from "@/utils/planDays";
import { otherWorkouts } from "@/utils/planShelf";
import { OtherWorkouts, StartRow } from "./OtherWorkouts";
import { PlanMatchCard } from "./PlanMatchCard";
import { TodayPlan } from "./TodayPlan";
import { SettingsRow, SettingsSection } from "@/features/menu/components/SettingsRow";
import { canMatchPlan } from "@/utils/planMatch";
import { localDayString, nextWorkoutName, parseDay, planLabel, startPlans, workoutDateIso } from "@/utils/workoutDates";

interface WorkoutFormModalProps {
  onClose: () => void;
  /** Without a plan: to the ready plans. */
  onOpenPlans: () => void;
  /** Saves the plan of the survey as the active one; false when it failed. */
  onChoosePlan: (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => Promise<boolean>;
  onSubmit: (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate: string;
    workoutPlanId?: string;
  }) => void | Promise<void>;
}

const icon = (d: string) => (
  <svg className="gg-icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function WorkoutFormModal({ onClose, onOpenPlans, onChoosePlan, onSubmit }: WorkoutFormModalProps) {
  const today = localDayString(new Date());
  const [workoutName, setWorkoutName] = useState("");
  const { user } = useAuth();
  const defaultGym = useGyms().find((g) => g.id === user?.defaultGymId);
  const [pickedGym, setPickedGym] = useState<GymChoice | null>(null);
  const gym = pickedGym ?? { gymId: defaultGym?.id ?? null, gymName: defaultGym?.name ?? "" };
  const [workoutDate, setWorkoutDate] = useState(today);
  const [showOptions, setShowOptions] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { plans, workouts, exercises } = useData();
  // The active plan comes first, as on Start (ADR 073, 076); the rest without its days.
  const ownPlans = useMemo(() => plans.filter((p) => p.creatorUserId === user?.id), [plans, user?.id]);
  const active = useMemo(() => activeGroup(ownPlans, user?.activePlanKey), [ownPlans, user?.activePlanKey]);
  const otherRows = useMemo(() => (active ? otherWorkouts(ownPlans, active.key, workouts) : []), [ownPlans, active, workouts]);
  const { favorites, others } = useMemo(() => {
    const rest = startPlans(plans.filter((p) => !active?.days.includes(p) && !otherRows.some((r) => r.day.id === p.id)), user?.id);
    // Under an active plan "Inne treningi" holds the favourites (ADR 130); what is not there folds away.
    return active ? { favorites: [], others: [...rest.favorites, ...rest.others] } : rest;
  }, [plans, active, otherRows, user?.id]);
  const [showOthers, setShowOthers] = useState(false);
  /** "Dobierz plan": the survey of Start in this window, and its plan being saved. */
  const [matching, setMatching] = useState(false);
  const [saving, setSaving] = useState(false);

  /** One tap starts the workout (#166), with the plan or empty; the options are used when filled in. */
  const start = async (plan?: WorkoutPlan) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmit({
        workoutName: nextWorkoutName(workoutName, plan) || undefined,
        gymName: gym.gymName || undefined,
        gymId: gym.gymId,
        workoutDate: workoutDateIso(parseDay(workoutDate)),
        workoutPlanId: plan?.id,
      });
    } catch {
      setIsSubmitting(false);
    }
  };

  const noPlans = !active && favorites.length + others.length === 0;
  const matchable = canMatchPlan(plans);
  const choosePlan = async (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    setSaving(true);
    // The chosen plan is active now, so the window shows its first day, ready to start.
    if (await onChoosePlan(firstDay, fitted)) setMatching(false);
    setSaving(false);
  };
  const optionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showOptions) optionsRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [showOptions]);

  const formattedDate = parseDay(workoutDate).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  if (matching) {
    return (
      <Modal isOpen onClose={onClose} onBack={saving ? undefined : () => setMatching(false)} title="Dobierz plan">
        <PlanMatchCard plans={plans} exercises={exercises} busy={saving} onChoose={(day, fitted) => void choosePlan(day, fitted)} onOpenPlans={onOpenPlans} onClose={() => setMatching(false)} />
      </Modal>
    );
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={!isSubmitting && (workoutName.trim() !== "" || pickedGym !== null || workoutDate !== today)}
      title="Nowy trening">
      <div className="flex flex-col gap-4 overflow-y-auto" style={{ maxHeight: "calc(100dvh - 180px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))" }}>
        {active && (
          <div data-testid="sheet-active-plan">
            <TodayPlan group={active} workouts={workouts} exercises={exercises ?? []} disabled={isSubmitting} onStart={(day) => void start(day)} />
          </div>
        )}
        <OtherWorkouts rows={otherRows} disabled={isSubmitting} onStart={(day) => void start(day)} />

        {noPlans && matchable && (
          <Invite photo="squat" title="Dobierzemy Ci plan" text="7 krótkich pytań i wiesz, co dziś ćwiczyć.">
            <Button size="lg" fullWidth onClick={() => setMatching(true)}>Dobierz plan</Button>
          </Invite>
        )}
        {noPlans && (
          <SettingsSection>
            <SettingsRow icon={icon("M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12h6M9 16h4")} label="Wybierz gotowy plan" desc="FBW, góra/dół i inne" onClick={onOpenPlans} />
            <SettingsRow icon={icon("M6 6v12M18 6v12M3 9v6M21 9v6M6 12h12")} label="Trenuj bez planu" desc="Ćwiczenia dodasz w trakcie" onClick={() => void start()} />
          </SettingsSection>
        )}
        {!noPlans && (
          <div className="flex flex-col gap-2">
            {favorites.map((plan) => (
              <StartRow key={plan.id} label={planLabel(plan)} subLabel={planLabel(plan) === plan.name ? undefined : plan.name} favorite={plan.isFavorite} detail={`${plan.items.length} ćw.`} disabled={isSubmitting} onClick={() => void start(plan)} />
            ))}
            {/* Above the other plans, so they fold back from the same place (#287). */}
            {others.length > 0 && (
              <button
                type="button"
                aria-expanded={showOthers}
                onClick={() => setShowOthers((v) => !v)}
                className="gg-link w-full min-h-11 rounded-xl text-[14px] font-semibold cursor-pointer border-none bg-transparent"
                style={{ color: "var(--gg-a2)" }}
              >
                {showOthers ? "Zwiń pozostałe plany" : `Pozostałe plany (${others.length})`}
              </button>
            )}
            {showOthers &&
              others.map((plan) => (
                <StartRow key={plan.id} label={planLabel(plan)} subLabel={planLabel(plan) === plan.name ? undefined : plan.name} favorite={plan.isFavorite} detail={`${plan.items.length} ćw.`} disabled={isSubmitting} onClick={() => void start(plan)} />
              ))}
            <StartRow label="Trenuj bez planu" subLabel="Ćwiczenia dodasz w trakcie" disabled={isSubmitting} onClick={() => void start()} />
          </div>
        )}

        {/* What applies to whichever start is tapped, said out loud (ADR 141). */}
        <button type="button" aria-expanded={showOptions} onClick={() => setShowOptions((v) => !v)} className="w-full min-h-11 px-1 flex items-center gap-2 text-left text-[14px] bg-transparent border-none cursor-pointer" style={{ color: "var(--gg-text-sub)" }}>
          <svg className="gg-icon shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          <span className="flex-1 min-w-0 truncate">{workoutDate === today ? "Dziś" : formattedDate}, {gym.gymName || "bez siłowni"}</span>
          <span className="shrink-0 font-bold" style={{ color: "var(--gg-a2)" }}>{showOptions ? "Zwiń" : "Zmień"}</span>
        </button>
        {showOptions && (
          <div ref={optionsRef} className="flex flex-col gap-4">
          <FormField label="Nazwa treningu" optional className="">
            <TextField
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
              placeholder="np. Klatka + Triceps"
            />
          </FormField>

          <GymField value={gym} onChange={setPickedGym} />

          <div>
            <label className="block text-label font-bold mb-1.5" style={{ color: "var(--gg-text-sub)" }}>
              Data treningu
            </label>
            <input
              type="date"
              value={workoutDate}
              onChange={(e) => setWorkoutDate(e.target.value)}
              max={today}
              className="hidden"
              id="workout-date-input"
            />
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("workout-date-input") as HTMLInputElement | null;
                if (el) {
                  if (typeof el.showPicker === "function") el.showPicker();
                  else el.click();
                }
              }}
              className="gg-input gg-look-row w-full px-3.5 py-3 rounded-xl text-[14px] flex justify-between items-center cursor-pointer transition-all"
              style={{ color: "var(--gg-text)" }}
            >
              <span>{formattedDate}</span>
              <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }}>
                <rect x="3" y="4" width="18" height="18" rx="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
            </button>
          </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
