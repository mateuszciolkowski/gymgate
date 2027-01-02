/** The coach's own words at the exercise, for this workout (ADR 177). */
export function CoachNote({ note }: { note: string }) {
  return (
    <div data-testid="coach-note" className="mb-3 rounded-xl p-3" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
      <span className="font-bold block mb-0.5 text-label" style={{ color: "var(--gg-a2)" }}>
        Uwaga od trenera
      </span>
      <p className="m-0 text-[14px] font-medium leading-relaxed whitespace-pre-wrap break-words" style={{ color: "var(--gg-text)" }}>
        {note}
      </p>
    </div>
  );
}
