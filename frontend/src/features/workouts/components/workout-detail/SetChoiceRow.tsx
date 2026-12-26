import type { ReadyValues } from "@/utils/readySet";
import { weightText, type WeightUnit } from "@/utils/weightUnit";

interface SetChoiceRowProps {
  /** The set about to be added: "Seria 3". */
  setNumber: number;
  /** "Jak ostatnio", from the second set only the values of the previous one (ADR 097); null when nothing is known. */
  last: ReadyValues | null;
  /** "Sugerowane"; null unless the assistant proposes something different from `last`. */
  suggested: ReadyValues | null;
  onPickLast: () => void;
  onPickSuggested: () => void;
  onOwn: () => void;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
}

const values = (v: ReadyValues, unit: WeightUnit) => `${weightText(v.weight, unit)} × ${v.reps}`;

/** The choice before a new set (#333, ADR 047): equal buttons, nothing pre-selected; the first two save in one tap, "Wpisz sam" opens the editor. */
export function SetChoiceRow({ setNumber, last, suggested, onPickLast, onPickSuggested, onOwn, unit = "kg" }: SetChoiceRowProps) {
  const button = (testId: string, label: string, sub: string | null, onClick: () => void) => (
    <button
      key={testId}
      type="button"
      data-testid={testId}
      aria-label={sub ? undefined : `Zapisz ${label}`}
      onClick={onClick}
      className="flex-1 min-w-0 min-h-[60px] rounded-xl px-1 py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all active:scale-[0.98]"
      style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
    >
      <span className="text-[14px] leading-[18px] font-bold num-tabular">{label}</span>
      {sub && (
        <span className="text-[12px] font-medium num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          {sub}
        </span>
      )}
    </button>
  );
  return (
    <div className="flex flex-col gap-2 py-2">
      <h4 className="m-0 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>
        Seria {setNumber}
      </h4>
      <div data-testid="set-choices" data-tour="set" className="flex gap-2 w-full">
        {last && (setNumber > 1 ? button("set-choice-last", values(last, unit), null, onPickLast) : button("set-choice-last", "Jak ostatnio", values(last, unit), onPickLast))}
        {suggested && button("set-choice-suggested", "Sugerowane", values(suggested, unit), onPickSuggested)}
        {button("set-choice-own", "Wpisz sam", `${unit} × powt.`, onOwn)}
      </div>
    </div>
  );
}
