import type { ProgressTip } from "@/utils/progressTip";
import type { ReadyValues } from "@/utils/readySet";
import { formatNumber } from "@/utils/numberFormat";
import { fromKg, type WeightUnit } from "@/utils/weightUnit";

interface SetChoiceRowProps {
  /** The set about to be added and how many are planned: "Seria 2 z 3". */
  setNumber: number;
  limit: number;
  /** What this very set was in the last workout: "· ostatnio 92,5 kg × 7", also with the suggestions off. */
  before?: string | null;
  /** "Powtórz": the previous set, before the first one the last workout; null when nothing is known. */
  last: ReadyValues | null;
  /** "Zacznij od" on a machine new to the user (ADR 166). */
  lastLabel?: string;
  /** The line under the heading and the second button (ADR 101). */
  tip: ProgressTip;
  onPick: (values: ReadyValues) => void;
  onOwn: () => void;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
}

const UNIT = "text-[13px] font-medium";

/** "60 kg × 8"; without a load only the reps. */
function Values({ weight, reps, unit }: ReadyValues & { unit: WeightUnit }) {
  const sub = { color: "var(--gg-text-sub)" };
  return (
    <span className="text-[17px] leading-6 font-extrabold whitespace-nowrap num-tabular">
      {Number(weight) > 0 ? (
        <>
          {formatNumber(fromKg(Number(weight), unit))} <span className={UNIT} style={sub}>{unit} ×</span> {reps}
        </>
      ) : (
        <>
          {reps} <span className={UNIT} style={sub}>powt.</span>
        </>
      )}
    </span>
  );
}

/** The choice before a new set (ADR 101): "Powtórz" and the assistant's button save in one tap and look the same; typing another result is the quiet button below. */
export function SetChoiceRow({ setNumber, limit, before = null, last, lastLabel = "Powtórz", tip, onPick, onOwn, unit = "kg" }: SetChoiceRowProps) {
  const { line, second } = tip;
  // The line below may already name every set of that workout.
  const shown = line?.startsWith("Ostatnio") ? null : before;
  const option = (testId: string, label: string, more: string | null, values: ReadyValues) => (
    <button
      type="button"
      data-testid={testId}
      onClick={() => onPick(values)}
      className="flex-1 min-w-0 min-h-[76px] rounded-xl px-1.5 py-2.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all active:scale-[0.98]"
      style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
    >
      <span className="text-[12px] leading-4 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
        {label}
        {more && <b style={{ color: "var(--gg-a2)" }}> {more}</b>}
      </span>{" "}
      <Values {...values} unit={unit} />
    </button>
  );
  const known = last || second;
  return (
    <div className="flex flex-col pt-3.5" style={{ borderTop: "1px solid var(--gg-border)" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h4 className="m-0 text-[14px] leading-5 font-bold num-tabular" style={{ color: "var(--gg-text)" }}>
          Seria {setNumber} z {limit}
          {shown && <span data-testid="set-before" className="font-normal text-[13px]" style={{ color: "var(--gg-text-sub)" }}> · ostatnio {shown}</span>}
        </h4>
        {known && setNumber === 1 && (
          <span className="text-[12px]" style={{ color: "var(--gg-text-sub)" }}>
            Dotknij, żeby zapisać
          </span>
        )}
      </div>
      {line && (
        <p role="status" data-testid="progress-tip" className="m-0 mt-0.5 text-[13px] leading-[18px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          {line}
        </p>
      )}
      <div data-testid="set-choices" data-tour="set" className="flex flex-col gap-2 mt-2.5">
        {known && (
          <div className="flex gap-2">
            {last && option("set-choice-last", lastLabel, null, last)}
            {second && option("set-choice-suggested", second.label, second.more, second.values)}
          </div>
        )}
        <button
          type="button"
          data-testid="set-choice-own"
          onClick={onOwn}
          className={`w-full rounded-xl flex items-center justify-center gap-2 text-[14px] cursor-pointer transition-all active:scale-[0.98] ${known ? "min-h-[48px] border-0 bg-transparent font-semibold" : "min-h-[56px] font-bold"}`}
          style={known ? { color: "var(--gg-text-sub)" } : { background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
        >
          <svg className="gg-icon shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          {known ? "Wpisz inny wynik" : "Wpisz wynik"}
        </button>
      </div>
    </div>
  );
}
