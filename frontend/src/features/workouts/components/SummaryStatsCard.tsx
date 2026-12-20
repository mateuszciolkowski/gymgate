import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { loadSummaryStats, saveSummaryStats } from "@/utils/progressionStore";
import { SUMMARY_STAT_IDS, SUMMARY_STAT_NAMES, SUMMARY_STATS_COUNT, type SummaryStat, type SummaryStatId } from "@/utils/summaryStats";

/**
 * Summary card on top of Treningi: the 3 stats chosen on this device; a tap on a tile opens the picker, except on the
 * "Waga" tile, which opens the body weight entry when `onAddWeight` is given. Same as the app's SummaryStatsCard.
 */
export function SummaryStatsCard({ stats, onAddWeight }: { stats: Record<SummaryStatId, SummaryStat>; onAddWeight?: () => void }) {
  const [chosen, setChosen] = useState(loadSummaryStats);
  const [picking, setPicking] = useState<SummaryStatId[] | null>(null);

  const toggle = (id: SummaryStatId) =>
    setPicking((p) => (!p ? p : p.includes(id) ? p.filter((x) => x !== id) : p.length < SUMMARY_STATS_COUNT ? [...p, id] : p));
  const done = () => {
    if (picking?.length !== SUMMARY_STATS_COUNT) return;
    saveSummaryStats(picking);
    setChosen(picking);
    setPicking(null);
  };

  return (
    <>
      <div data-testid="summary-stats" className="gg-card gg-look-card w-full p-3.5 mb-5 flex items-stretch">
        {chosen.map((id, i) => (
          <button
            key={id}
            type="button"
            data-testid={`summary-stat-${id}`}
            aria-label={id === "bodyWeight" && onAddWeight ? "Dodaj dzisiejszą wagę" : "Zmień statystyki"}
            onClick={id === "bodyWeight" && onAddWeight ? onAddWeight : () => setPicking(chosen)}
            className={`gg-stat flex-1 min-w-0 num-tabular text-left cursor-pointer bg-transparent border-0 p-0 transition-transform active:scale-[0.98] ${i > 0 ? "pl-3 ml-3 border-l" : ""}`}
            style={{ borderColor: "var(--gg-border)" }}
          >
            <span className="flex items-center justify-between gap-1">
              <span className="text-label font-bold block truncate" style={{ color: "var(--gg-text-muted)" }}>
                {stats[id].label}
              </span>
              {id === "bodyWeight" && onAddWeight && (
                <span
                  aria-hidden="true"
                  data-testid="weight-add-badge"
                  className="shrink-0 w-[18px] h-[18px] rounded-full flex items-center justify-center text-[14px] font-bold leading-none"
                  style={{ background: "var(--gg-a1)", color: "var(--gg-on-accent)" }}
                >
                  +
                </span>
              )}
            </span>
            <strong className="gg-stat-value font-extrabold text-[16px] block truncate" style={{ color: "var(--gg-text)" }}>
              {stats[id].value}
            </strong>
            <span className="text-label block truncate" style={{ color: "var(--gg-text-muted)" }}>
              {stats[id].unit || "\u00a0"}
            </span>
          </button>
        ))}
      </div>

      <Modal isOpen={picking !== null} onClose={() => setPicking(null)} title="Wybierz statystyki" subtitle="Zaznacz 3, w kolejności na karcie">
        <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
          {SUMMARY_STAT_IDS.map((id) => {
            const order = picking?.indexOf(id) ?? -1;
            const full = (picking?.length ?? 0) >= SUMMARY_STATS_COUNT;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={order >= 0}
                disabled={order < 0 && full}
                onClick={() => toggle(id)}
                className="w-full min-h-11 rounded-xl px-3 py-2.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  background: "var(--gg-surface2)",
                  border: `1px solid ${order >= 0 ? "var(--gg-a1)" : "var(--gg-border)"}`,
                }}
              >
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0"
                  style={
                    order >= 0
                      ? { background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }
                      : { border: "1px solid var(--gg-border-med)" }
                  }
                >
                  {order >= 0 ? order + 1 : ""}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-semibold truncate" style={{ color: "var(--gg-text)" }}>
                    {SUMMARY_STAT_NAMES[id]}
                  </span>
                  <span className="block text-[12px] num-tabular truncate" style={{ color: "var(--gg-text-sub)" }}>
                    {stats[id].value}
                    {stats[id].unit && ` ${stats[id].unit}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <Button className="mt-4" fullWidth disabled={picking?.length !== SUMMARY_STATS_COUNT} onClick={done}>
          Gotowe
        </Button>
      </Modal>
    </>
  );
}
