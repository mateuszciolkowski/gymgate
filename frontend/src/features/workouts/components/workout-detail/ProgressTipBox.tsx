import type { ProgressTip } from "@/utils/progressTip";

/** The assistant's box above the sets (ADR 097): what to add today and why, then one short line after a set done as suggested. */
export function ProgressTipBox({ tip }: { tip: ProgressTip }) {
  return (
    <div role="status" data-testid="progress-tip" className="mb-2 px-3 py-2 rounded-xl" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-a1)" }}>
      <p className="m-0 text-[13px] font-bold num-tabular" style={{ color: "var(--gg-a2)" }}>{tip.title}</p>
      {tip.text && <p className="m-0 mt-0.5 text-[12px] leading-[18px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>{tip.text}</p>}
    </div>
  );
}
