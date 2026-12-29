import { useState, type ReactNode } from "react";
import { Button, IconButton, Modal } from "@/components/ui";
import { mainParts, planParts } from "@/features/exercises/musclePick";
import type { Exercise, Workout, WorkoutPlan } from "@/types";
import { bodyPartLabel } from "@/utils/muscles";
import { dayTitle, programVersion, recommendedDayId, type PlanGroup } from "@/utils/planDays";
import { mainWorkouts, trainedToday } from "@/utils/workoutDates";
import { isFavoriteGroup, isOutsideGoal, programLastDone } from "@/utils/planShelf";
import { AUDIENCE_LABEL } from "@/utils/planTabs";
import { familyDays, planWho, whoVariants, type PlanFamily, type PlanWho } from "@/utils/planFamilies";
import { exercisesWord } from "@/utils/plural";
import { supersetLabels } from "@/utils/superset";
import { GoalSwitch } from "./GoalSwitch";
import { PlanExerciseRow } from "./PlanExerciseRow";
import { NewVersionConfirm } from "./NewVersionConfirm";

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });

interface MenuAction {
  label: string;
  onClick: () => void;
  danger?: boolean;
}

/** "⋯" of a plan (or of a built-in day, for an admin). `onNewVersion` adds "Utwórz nową wersję", which asks first (ADR 046). */
function PlanMenu({ title, actions, onNewVersion, children }: { title: string; actions: MenuAction[]; onNewVersion?: () => Promise<unknown>; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const all: MenuAction[] = onNewVersion ? [...actions, { label: "Utwórz nową wersję", onClick: () => setVersionOpen(true) }] : actions;
  const button = (a: MenuAction) => (
    <Button
      key={a.label}
      variant={a.danger ? "danger" : "secondary"}
      fullWidth
      onClick={() => {
        setOpen(false);
        a.onClick();
      }}
    >
      {a.label}
    </Button>
  );
  return (
    <>
      <IconButton label="Więcej" variant="ghost" size={44} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, fontWeight: 700 }}>⋯</span>
      </IconButton>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={title} maxWidth="sm">
        <div className="flex flex-col gap-2">
          {all.filter((a) => !a.danger).map(button)}
          {children}
          {all.filter((a) => a.danger).map(button)}
        </div>
      </Modal>
      {onNewVersion && <NewVersionConfirm isOpen={versionOpen} onConfirm={onNewVersion} onClose={() => setVersionOpen(false)} />}
    </>
  );
}

function Chevron({ up, size = 16 }: { up: boolean; size?: number }) {
  return (
    <svg className="gg-icon shrink-0 transition-transform" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--gg-text-muted)", transform: up ? "rotate(180deg)" : undefined }}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** One choice of a ready plan: for whom, or how many days a week (ADR 117). */
function VariantTabs({ label, options, value, onChange }: { label: string; options: [id: string, label: string][]; value: string | null; onChange: (id: string) => void }) {
  return (
    <div role="group" aria-label={label} className="gg-tabs gg-tabs-quiet flex wide:flex-1">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)} className="gg-tab flex-1 min-h-11 px-1 text-[14px] font-bold cursor-pointer transition-all">
          {text}
        </button>
      ))}
    </div>
  );
}

/** The day's exercises: photo, name and main parts, with superset marks (#341) and alternatives (#295). */
function DayExercises({ plan, exercisesById }: { plan: WorkoutPlan; exercisesById: Map<string, Exercise> }) {
  const labels = supersetLabels(plan.items);
  return (
    <ol className="list-none m-0 px-4 pb-2">
      {plan.items.map((item, i) => {
        const exercise = exercisesById.get(item.exerciseId);
        const alternatives = (item.alternativeExerciseIds ?? []).flatMap((id) => exercisesById.get(id)?.name ?? []);
        return (
          <PlanExerciseRow
            key={item.id}
            exercise={exercise}
            name={item.exercise.name}
            sub={mainParts(exercise ?? item.exercise).map(bodyPartLabel).join(", ")}
            first={i === 0}
            mark={
              labels[i] && (
                <span
                  data-testid={`plan-preview-superset-${item.id}`}
                  aria-label={`Superseria ${labels[i]}`}
                  className="gg-chip gg-look-row text-label num-tabular font-bold px-1.5 py-0.5 rounded-lg ml-2"
                  style={{ color: "var(--gg-a2)" }}
                >
                  {labels[i]}
                </span>
              )
            }
          >
            {alternatives.length > 0 && (
              <p className="text-label m-0" style={{ color: "var(--gg-text-muted)" }}>Zamiennie: {alternatives.join(", ")}</p>
            )}
          </PlanExerciseRow>
        );
      })}
    </ol>
  );
}

export interface PlanCardProps {
  group: PlanGroup<WorkoutPlan>;
  /** The plan with its variants: for whom and how many days a week (ADR 113, 117); `group` is the one shown. */
  family: PlanFamily<WorkoutPlan>;
  onWho: (who: PlanWho) => void;
  onVariant: (key: string) => void;
  /** "Moje": can be started, edited and set active; otherwise a built-in template, which is copied (ADR 058). */
  mine: boolean;
  active: boolean;
  isOpen: boolean;
  /** Missing on the active plan: it is always open. */
  onToggle?: () => void;
  workouts: Workout[];
  exercisesById: Map<string, Exercise>;
  /** The user may change this row: an admin also changes built-in ones. */
  canEdit: boolean;
  onStart: (plan: WorkoutPlan) => void | Promise<void>;
  onCopy: () => void;
  onEditPlan: (plan: WorkoutPlan) => void;
  onEditProgram: (programId: string) => void;
  onActivate: (active: boolean) => void;
  onFavorite: () => void;
  /** "Licz do celu tygodnia" (ADR 125). */
  onOutsideGoal: (outsideGoal: boolean) => void;
  onNewVersion: (plan: WorkoutPlan) => Promise<unknown>;
  onDelete: (plan: WorkoutPlan) => void;
}

/**
 * A plan on Plany (ADR 081, the app's PlanCard). Closed: one row. Open: its days as rows that show their exercises on a
 * tap. The active plan has the accent frame and the only filled button, for today's day; everything rare is under "⋯".
 */
export function PlanCard({ group, family, onWho, onVariant, mine, active, isOpen, onToggle, workouts, exercisesById, canEdit, onStart, onCopy, onEditPlan, onEditProgram, onActivate, onFavorite, onOutsideGoal, onNewVersion, onDelete }: PlanCardProps) {
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const { days, programId } = group;
  const first = days[0]!;
  const today = active ? days.find((d) => d.id === recommendedDayId(days, workouts)) : undefined;
  const favorite = mine && isFavoriteGroup(group);
  const version = programVersion(days);
  const lastDone = mine ? programLastDone(days, workouts) : null;
  const meta = [
    programId ? family.variants.length > 1 ? "Kilka wariantów" : familyDays([group]) : `${first.items.length} ${exercisesWord(first.items.length)}`,
    !programId && first.shortName && first.shortName !== first.name && `Skrót: ${first.shortName}`,
    mine && version > 1 && `Wersja ${version}`,
    mine ? (lastDone ? `ostatnio ${dayMonth(lastDone)}` : "jeszcze bez treningu") : family.who.length > 1 ? "Kobieta i mężczyzna" : AUDIENCE_LABEL[first.audience ?? "UNISEX"],
    mine && isOutsideGoal(group) && "poza celem",
  ].filter(Boolean).join(" · ");

  const who = planWho(group.name);
  const dayVariants = whoVariants(family, who);

  const start = async (plan: WorkoutPlan) => {
    if (starting) return;
    setStarting(true);
    try {
      await onStart(plan);
    } catch {
      // the caller reports the error; unlock the button for a retry
    } finally {
      setStarting(false);
    }
  };

  const rowActions = (plan: WorkoutPlan): MenuAction[] => [
    { label: "Edytuj plan", onClick: () => onEditPlan(plan) },
    { label: "Usuń plan", onClick: () => onDelete(plan), danger: true },
  ];
  const ownActions: MenuAction[] = [
    ...(programId ? [{ label: "Edytuj plan", onClick: () => onEditProgram(programId) }] : rowActions(first)),
    { label: favorite ? "Usuń z ulubionych" : "Dodaj do ulubionych", onClick: onFavorite },
    ...(active ? [{ label: "Wyłącz jako aktywny", onClick: () => onActivate(false) }] : []),
  ];

  const title = (
    <span className="flex-1 min-w-0">
      <span className="flex items-center gap-2 flex-wrap">
        <h3 className="font-barlow font-bold leading-tight m-0 min-w-0 break-words" style={{ fontSize: isOpen ? 20 : 16, color: "var(--gg-text)" }}>{family.name}</h3>
        {favorite && <span role="img" aria-label="Ulubiony" className="text-[14px] leading-none" style={{ color: "var(--gg-text-sub)" }}>★</span>}
        {active && (
          <span data-testid={`plan-active-label-${group.key}`} className="gg-chip gg-look-fill text-label font-bold px-2 py-0.5 rounded-md" style={{ color: "var(--gg-a2)" }}>Aktywny</span>
        )}
      </span>
      <span data-testid={`plan-meta-${group.key}`} className="block text-[13px] mt-0.5 num-tabular" style={{ color: "var(--gg-text-muted)" }}>{meta}</span>
    </span>
  );

  return (
    <section
      aria-label={family.name}
      data-testid={`program-${family.key}`}
      className={`gg-card gg-look-plan overflow-hidden ${active ? "gg-card-active gg-item-open" : ""}`}
    >
      <div className="flex items-center pr-2">
        {onToggle ? (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onToggle}
            className="gg-row flex-1 min-w-0 flex items-center gap-3 text-left bg-transparent border-none cursor-pointer py-2.5 pl-4 pr-2"
            style={{ minHeight: 68 }}
          >
            {title}
            <Chevron up={isOpen} />
          </button>
        ) : (
          <div className="flex-1 min-w-0 flex items-center py-2.5 pl-4 pr-2" style={{ minHeight: 68 }}>{title}</div>
        )}
        {/* A computer is where plans are made (ADR 095), so editing is one click there, not a menu. */}
        {mine && isOpen && <Button variant="secondary" size="sm" className="max-[1023px]:hidden mr-1" onClick={() => (programId ? onEditProgram(programId) : onEditPlan(first))}>Edytuj</Button>}
        {mine && isOpen && <PlanMenu title={group.name} actions={ownActions} onNewVersion={programId ? undefined : () => onNewVersion(first)}>
          <GoalSwitch outsideGoal={isOutsideGoal(group)} onChange={onOutsideGoal} active={active} />
        </PlanMenu>}
      </div>

      {isOpen && (
        <>
          {family.variants.length > 1 && (
            <div className="px-4 pt-1 pb-3 flex flex-col gap-2 wide:flex-row wide:gap-3">
              {family.who.length > 1 && (
                <VariantTabs label="Dla kogo" options={family.who.map((w) => [w, w])} value={who} onChange={(w) => onWho(w as PlanWho)} />
              )}
              {dayVariants.length > 1 && (
                <VariantTabs label="Ile dni w tygodniu" options={dayVariants.map((v) => [v.key, familyDays([v])])} value={group.key} onChange={onVariant} />
              )}
            </div>
          )}
          {(!mine || today || !active) && (
            <div className="px-4 pt-1 pb-3.5">
              {!mine ? (
                <Button size="lg" fullWidth data-tour="use" onClick={onCopy}>Dodaj do moich planów</Button>
              ) : today ? (
                <Button size="lg" fullWidth data-testid="plan-start-today" disabled={starting} onClick={() => void start(today)}>
                  {programId ? `Rozpocznij ${dayTitle(today)}` : "Rozpocznij trening"}
                </Button>
              ) : (
                <Button variant="secondary" fullWidth data-testid={`plan-active-${group.key}`} onClick={() => onActivate(true)}>Ustaw jako aktywny</Button>
              )}
            </div>
          )}
          {days.map((d) => {
            const shown = openDay === d.id;
            const name = programId ? dayTitle(d) : "Ćwiczenia";
            const parts = planParts(d, exercisesById).map(bodyPartLabel).join(", ");
            const sub = [programId && `${d.items.length} ${exercisesWord(d.items.length)}`, parts].filter(Boolean).join(" · ");
            return (
              <div key={d.id} style={{ borderTop: "1px solid var(--gg-border)" }}>
                <div className="flex items-center pr-2">
                  <button
                    type="button"
                    aria-expanded={shown}
                    data-tour={mine ? undefined : "day"}
                    onClick={() => setOpenDay(shown ? null : d.id)}
                    className="gg-row flex-1 min-w-0 text-left bg-transparent border-none cursor-pointer py-2 pl-4 pr-2"
                    style={{ minHeight: 60 }}
                  >
                    <span className="flex items-center gap-1.5">
                      <h4 className="m-0 min-w-0 truncate text-[15px] leading-5 font-semibold" style={{ color: "var(--gg-text)" }}>{name}</h4>
                      <Chevron up={shown} size={15} />
                    </span>
                    <span className="block text-[13px] leading-[18px]" style={{ color: "var(--gg-text-muted)" }}>
                      {sub}
                      {programId && d.dayOptional && <span data-testid={`plan-extra-${d.id}`}>{sub ? " · " : ""}Dodatkowy</span>}
                    </span>
                  </button>
                  {!mine ? (
                    canEdit && <PlanMenu title={d.name} actions={rowActions(d)} onNewVersion={() => onNewVersion(d)} />
                  ) : d === today ? (
                    programId && <span className="px-2 text-[13px] font-bold shrink-0" style={{ color: "var(--gg-a2)" }}>{trainedToday(mainWorkouts(workouts, group.days)) ? "Następny" : "Dziś"}</span>
                  ) : (
                    <button
                      type="button"
                      disabled={starting}
                      aria-label={`Zacznij trening: ${programId ? name : group.name}`}
                      onClick={() => void start(d)}
                      className="min-h-11 px-2 shrink-0 text-[14px] font-bold bg-transparent border-none cursor-pointer disabled:opacity-50"
                      style={{ color: "var(--gg-text)" }}
                    >
                      Zacznij
                    </button>
                  )}
                </div>
                {shown && <DayExercises plan={d} exercisesById={exercisesById} />}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
