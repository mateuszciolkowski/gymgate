import type { WorkoutPlan } from "@/types";

interface OtherWorkoutsProps {
  /** From `otherWorkouts`. */
  rows: { day: WorkoutPlan; name: string; sub: string }[];
  disabled?: boolean;
  onStart: (plan: WorkoutPlan) => void;
}

/** "Inne treningi" (ADR 125): the quiet rows under the active plan, the same on Start and in "Nowy trening". Nothing without such plans. */
export function OtherWorkouts({ rows, disabled = false, onStart }: OtherWorkoutsProps) {
  if (rows.length === 0) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="other-workouts">
      <div className="text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>Inne treningi</div>
      {rows.map(({ day, name, sub }) => (
        <StartRow key={day.id} label={name} subLabel={sub || undefined} detail={`${day.items.length} ćw.`} disabled={disabled} onClick={() => onStart(day)} />
      ))}
    </div>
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

/** A plan that starts with one tap. */
export function StartRow({ label, subLabel, detail, favorite, disabled, onClick }: StartRowProps) {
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
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="gg-icon gg-row-chevron shrink-0" style={{ color: "var(--gg-text-muted)" }}>
        <polyline points="9 6 15 12 9 18"/>
      </svg>
    </button>
  );
}
