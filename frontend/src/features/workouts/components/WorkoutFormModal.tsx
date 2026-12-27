import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { GymField } from "@/features/gyms/GymField";
import { useGyms, type GymChoice } from "@/utils/gyms";
import { Button, FormField, Modal, TextField } from "@/components/ui";
import type { WorkoutPlan } from "@/types";
import { activeGroup } from "@/utils/planDays";
import { TodayPlan } from "./TodayPlan";
import { localDayString, nextWorkoutName, parseDay, planLabel, startPlans, workoutDateIso } from "@/utils/workoutDates";

interface WorkoutFormModalProps {
  onClose: () => void;
  /** Without a plan: to the ready plans. */
  onOpenPlans: () => void;
  onSubmit: (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate: string;
    workoutPlanId?: string;
  }) => void | Promise<void>;
}

export function WorkoutFormModal({ onClose, onOpenPlans, onSubmit }: WorkoutFormModalProps) {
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
  const active = useMemo(() => activeGroup(plans.filter((p) => p.creatorUserId === user?.id), user?.activePlanKey), [plans, user?.id, user?.activePlanKey]);
  const { favorites, others } = useMemo(() => startPlans(plans.filter((p) => !active?.days.includes(p)), user?.id), [plans, active, user?.id]);
  const [showOthers, setShowOthers] = useState(false);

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

  const formattedDate = parseDay(workoutDate).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={!isSubmitting && (workoutName.trim() !== "" || pickedGym !== null || workoutDate !== today)}
      title="Nowy trening" subtitle="Dotknij, żeby zacząć">
      <div className="flex flex-col gap-4 overflow-y-auto" style={{ maxHeight: "calc(100dvh - 180px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))" }}>
        {active && (
          <div data-testid="sheet-active-plan">
            <TodayPlan group={active} workouts={workouts} exercises={exercises ?? []} disabled={isSubmitting} onStart={(day) => void start(day)} />
          </div>
        )}

        {/* The rarer ways to start come after the plan (ADR 076); the options apply to whichever start is tapped. */}
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1 min-w-0" disabled={isSubmitting} onClick={() => void start()}>
            Pusty trening
          </Button>
          <Button variant="secondary" className="flex-1 min-w-0 !px-2" aria-expanded={showOptions} onClick={() => setShowOptions((v) => !v)}>
            <span className="inline-flex items-center justify-center gap-1.5">
              Data i siłownia
              <svg className={`gg-icon shrink-0 transition-transform ${showOptions ? "rotate-180" : ""}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </span>
          </Button>
        </div>

        {showOptions && (
          <>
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

          </>
        )}

        <div className="flex flex-col gap-2">
          {!active && favorites.length + others.length === 0 && (
            <>
              <p className="text-[13px] m-0 mt-1 text-center" style={{ color: "var(--gg-text-muted)" }}>
                Nie masz jeszcze planu.
              </p>
              <Button variant="secondary" onClick={onOpenPlans}>
                Zobacz gotowe plany
              </Button>
            </>
          )}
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
        </div>
      </div>
    </Modal>
  );
}

interface StartRowProps {
  label: string;
  subLabel?: string;
  detail?: string;
  favorite?: boolean;
  disabled: boolean;
  onClick: () => void;
}

function StartRow({ label, subLabel, detail, favorite, disabled, onClick }: StartRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="gg-list-row gg-look-row w-full min-h-[52px] px-3.5 py-2.5 rounded-xl text-left flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-50"
      style={{ color: "var(--gg-text)" }}
    >
      {favorite && <span role="img" aria-label="Ulubiony" className="gg-row-marker" style={{ color: "var(--gg-a1)" }}>★</span>}
      <span className="flex-1 min-w-0 leading-snug">
        <span className="block text-[15px] font-bold">{label}</span>
        {subLabel && <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>{subLabel}</span>}
      </span>
      {detail && <span className="text-[12px] shrink-0 num-tabular" style={{ color: "var(--gg-text-muted)" }}>{detail}</span>}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="gg-icon gg-row-chevron shrink-0" style={{ color: "var(--gg-a2)" }}>
        <polyline points="9 6 15 12 9 18"/>
      </svg>
    </button>
  );
}
