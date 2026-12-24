import { bodyPartLabel, musclesOfPart } from "@/utils/muscles";
import { formatNumber } from "@/utils/numberFormat";
import { WEEKLY_SETS_TARGET } from "@/utils/progression";
import type { PartVolume } from "@/utils/planVolume";

interface PlanVolumePanelProps {
  rows: PartVolume[];
  /** Muscles the library is filtered by. */
  picked: readonly string[];
  onPick: (muscles: string[]) => void;
}

const dayText = (r: PartVolume) => (r.sets === 0 ? "brak" : r.days === 0 ? "pośrednio" : `${r.days} ${r.days === 1 ? "dzień" : "dni"}`);

/** Sets per body part of the whole plan (ADR 095); a row filters the library to that part. */
export function PlanVolumePanel({ rows, picked, onPick }: PlanVolumePanelProps) {
  // Twice the line fills the bar: past that more sets add little, and one big part must not flatten the rest.
  const max = WEEKLY_SETS_TARGET * 2;
  return (
    <section aria-label="Serie na partię" className="gg-card gg-look-card p-3.5" data-testid="plan-volume">
      <h2 className="m-0 font-barlow font-bold text-[16px] leading-tight" style={{ color: "var(--gg-text)" }}>Serie na partię</h2>
      <p className="m-0 mt-0.5 mb-2 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
        Cały plan raz. Kreska to {WEEKLY_SETS_TARGET} serii.
      </p>
      {rows.map((r) => {
        const muscles = musclesOfPart(r.part);
        const on = muscles.length > 0 && muscles.length === picked.length && muscles.every((m) => picked.includes(m));
        const label = bodyPartLabel(r.part);
        return (
          <button
            key={r.part}
            type="button"
            aria-pressed={on}
            aria-label={`${label}: ${formatNumber(r.sets)} serii, ${dayText(r)}. Pokaż ćwiczenia`}
            onClick={() => onPick(on ? [] : muscles)}
            className="gg-row w-full -mx-1.5 px-1.5 rounded-lg grid items-center gap-2 text-[13px] text-left border-none cursor-pointer"
            style={{ width: "calc(100% + 12px)", minHeight: 32, gridTemplateColumns: "72px 1fr 30px 62px", background: on ? "var(--gg-surface2)" : "transparent", color: "var(--gg-text-sub)" }}
          >
            <span className="truncate">{label}</span>
            <span className="relative block h-2 rounded-full" style={{ background: "var(--gg-surface3)" }}>
              <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (r.sets / max) * 100)}%`, background: "var(--gg-a1)", opacity: r.sets < WEEKLY_SETS_TARGET ? 0.55 : 1 }} />
              <span className="absolute -top-0.5 -bottom-0.5 w-0.5" style={{ left: `${(WEEKLY_SETS_TARGET / max) * 100}%`, background: "var(--gg-text-sub)" }} />
            </span>
            <strong className="text-right num-tabular" style={{ color: "var(--gg-text)" }}>{formatNumber(r.sets)}</strong>
            <span className="text-right text-[12px]" style={{ color: r.sets === 0 ? "var(--gg-text)" : "var(--gg-text-muted)", fontWeight: r.sets === 0 ? 700 : 400 }}>{dayText(r)}</span>
          </button>
        );
      })}
    </section>
  );
}
