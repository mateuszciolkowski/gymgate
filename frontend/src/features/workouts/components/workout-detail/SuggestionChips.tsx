import type { SuggestedSet } from "@/utils/progression";
import { formatNumber } from "@/utils/numberFormat";

export interface DraftValues {
  weight: string;
  reps: string;
}

interface SuggestionChipsProps {
  last: DraftValues;
  /** Null when the assistant has nothing to add for this set (ADR 020). */
  suggested: SuggestedSet | null;
  /** Values in the open editor; null when there is none and a tap saves the set (#167). */
  current: DraftValues | null;
  /** Off by default (#138): then only "Jak ostatnio" is offered. */
  showSuggested: boolean;
  onPick: (values: DraftValues) => void;
}

const same = (a: DraftValues, b: DraftValues) => Number(a.weight) === Number(b.weight) && Number(a.reps) === Number(b.reps);
const label = (v: DraftValues) => `${formatNumber(v.weight)} kg × ${v.reps}`;

/** "Jak ostatnio" / "Sugerowane" above the new set (ADR 020, #138); with the assistant on, both show only when it wants more than last time. */
export function SuggestionChips({ last, suggested, current, showSuggested, onPick }: SuggestionChipsProps) {
  const next = suggested && { weight: suggested.weight, reps: String(suggested.reps) };
  if (showSuggested && (!next || same(next, last))) return null;
  const options = [
    { key: "last", title: "Jak ostatnio", values: last },
    ...(showSuggested && next ? [{ key: "suggested", title: "Sugerowane", values: next }] : []),
  ];
  return (
    <div className={`grid gap-2 ${options.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
      {options.map((o) => {
        const active = current !== null && same(o.values, current);
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(o.values)}
            className="flex flex-col items-start px-3 py-2 rounded-xl cursor-pointer transition-all text-left"
            style={{
              background: active ? "var(--gg-surface)" : "var(--gg-surface2)",
              border: active ? "1.5px solid var(--gg-a1)" : "1px solid var(--gg-border)",
            }}
          >
            <span className="text-label font-bold uppercase tracking-wider" style={{ color: o.key === "suggested" ? "var(--gg-a2)" : "var(--gg-text-muted)" }}>
              {o.title}
            </span>
            <span className="font-barlow font-extrabold text-[15px] num-tabular" style={{ color: "var(--gg-text)" }}>
              {label(o.values)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
