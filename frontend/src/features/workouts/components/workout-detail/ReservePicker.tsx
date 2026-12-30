import { RESERVE_CHOICES, reserveText } from "@/utils/timedSets";

/** 0, 1, 2, 3, 4+ repetitions left after a set (ADR 157); a second tap on the chosen one takes it back. */
export function ReservePicker({ value, onPick }: { value: number | null; onPick: (left: number | null) => void }) {
  return (
    <div role="group" aria-label="Powtórzenia w zapasie" className="grid grid-cols-5 gap-2">
      {RESERVE_CHOICES.map((n) => {
        const on = value === n;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            data-testid={`reserve-${n}`}
            onClick={() => onPick(on ? null : n)}
            className="min-h-11 min-w-11 rounded-xl font-barlow font-extrabold text-[17px] num-tabular cursor-pointer transition-transform active:scale-[0.96]"
            style={{
              background: on ? "var(--gg-a1)" : "var(--gg-surface)",
              color: on ? "var(--gg-on-accent)" : "var(--gg-text)",
              border: `1px solid ${on ? "var(--gg-a1)" : "var(--gg-border-med)"}`,
            }}
          >
            {reserveText(n)}
          </button>
        );
      })}
    </div>
  );
}

/** Asked under a set just saved; the next set can be logged without an answer. */
export function ReserveQuestion({ onAnswer }: { onAnswer: (left: number | null) => void }) {
  return (
    <div data-testid="reserve-question" className="mt-1 mb-3 rounded-xl p-3" style={{ background: "var(--gg-surface2)" }}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h4 className="m-0 text-[14px] leading-5 font-semibold" style={{ color: "var(--gg-text)" }}>Ile powtórzeń jeszcze by weszło?</h4>
        <button type="button" onClick={() => onAnswer(null)} className="shrink-0 min-h-11 px-2 text-[13px] font-semibold bg-transparent border-none cursor-pointer" style={{ color: "var(--gg-text-sub)" }}>
          Pomiń
        </button>
      </div>
      <ReservePicker value={null} onPick={onAnswer} />
    </div>
  );
}
