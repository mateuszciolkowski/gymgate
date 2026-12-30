import { RESERVE_CHOICES, reserveText } from "@/utils/timedSets";

/** Opens under a set when its "zapas 2" is tapped: 0, 1, 2, 3, 4+ repetitions left (ADR 158). */
export function ReservePicker({ value, onPick }: { value: number | null; onPick: (left: number) => void }) {
  return (
    <div data-testid="reserve-box" className="mt-1 mb-3 rounded-xl p-3" style={{ background: "var(--gg-surface2)" }}>
    <h4 className="m-0 mb-2 text-[14px] leading-5 font-semibold" style={{ color: "var(--gg-text)" }}>Ile powtórzeń jeszcze by weszło?</h4>
    <div role="group" aria-label="Powtórzenia w zapasie" className="grid grid-cols-5 gap-2">
      {RESERVE_CHOICES.map((n) => {
        const on = value === n;
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            data-testid={`reserve-${n}`}
            onClick={() => onPick(n)}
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
    </div>
  );
}
