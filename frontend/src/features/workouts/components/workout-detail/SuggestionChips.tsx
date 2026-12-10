import type { SuggestedSet } from "@/utils/progression";
import { formatNumber } from "@/utils/numberFormat";

export interface DraftValues {
  weight: string;
  reps: string;
}

interface SuggestionChipsProps {
  last: DraftValues;
  suggested: SuggestedSet | null;
  current: DraftValues;
  /** Off by default (#138): then only "Jak ostatnio" is offered. */
  showSuggested: boolean;
  onPick: (values: DraftValues) => void;
}

const same = (a: DraftValues, b: DraftValues) => Number(a.weight) === Number(b.weight) && Number(a.reps) === Number(b.reps);
const label = (v: DraftValues) => `${formatNumber(v.weight)} kg × ${v.reps}`;

/** "Jak ostatnio" / "Sugerowane" above the new set (ADR 011, #138); "Sugerowane" only when switched on, and then hidden when it equals the last values. */
export function SuggestionChips({ last, suggested, current, showSuggested, onPick }: SuggestionChipsProps) {
  if (!suggested) return null;
  const next = { weight: suggested.weight, reps: String(suggested.reps) };
  if (showSuggested && same(next, last)) return null;
  const options = [
    { key: "last", title: "Jak ostatnio", values: last },
    ...(showSuggested ? [{ key: "suggested", title: "Sugerowane", values: next }] : []),
  ];
  return (
    <div className={`grid gap-2 ${options.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
      {options.map((o) => {
        const active = same(o.values, current);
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
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: o.key === "suggested" ? "var(--gg-a2)" : "var(--gg-text-muted)" }}>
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
