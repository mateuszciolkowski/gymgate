/** "3 × 6-8" on a row of a plan: opens "Serie i powtórzenia" of the exercise (ADR 095, D-231). */
export function SetsButton({ text, timed, onClick }: { text: string; timed?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Serie i ${timed ? "czas" : "powtórzenia"}: ${text}, zmień`}
      onClick={onClick}
      className="hit-44 shrink-0 min-w-[84px] text-center px-2 py-1.5 rounded-lg text-[14px] font-bold num-tabular whitespace-nowrap cursor-pointer"
      style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
    >
      {text}
    </button>
  );
}
