import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { loadSummaryStats, saveSummaryStats } from "@/utils/progressionStore";
import { cardStats, pickedStatsCount, SUMMARY_STAT_IDS, SUMMARY_STAT_NAMES, type SummaryStat, type SummaryStatId } from "@/utils/summaryStats";

interface Props {
  stats: Record<SummaryStatId, SummaryStat>;
  /** "Zapisywanie wagi" (ADR 053): "Waga" is the fixed third tile. */
  tracking: boolean;
  /** No weight logged for today: with tracking the "Waga" tile is highlighted (ADR 061). */
  weightDue: boolean;
  onAddWeight: () => void;
}

/**
 * Card of "Twoje osiągnięcia" in Statystyki (ADR 112): 3 tiles; a tap opens the picker, a tap on "Waga" the body weight entry. With weight tracking
 * (ADR 053) "Waga" is always the third tile, so the user picks two; without it "Waga" is an optional pick (ADR 061).
 * Same as the app's SummaryStatsCard.
 */
export function SummaryStatsCard({ stats, tracking, weightDue, onAddWeight }: Props) {
  const pickable = tracking ? SUMMARY_STAT_IDS.filter((id) => id !== "bodyWeight") : SUMMARY_STAT_IDS;
  const [stored, setStored] = useState(loadSummaryStats);
  const chosen = cardStats(stored, tracking);
  const count = pickedStatsCount(tracking);
  const [picking, setPicking] = useState<SummaryStatId[] | null>(null);

  const toggle = (id: SummaryStatId) =>
    setPicking((p) => (!p ? p : p.includes(id) ? p.filter((x) => x !== id) : p.length < count ? [...p, id] : p));
  const done = () => {
    if (picking?.length !== count) return;
    const next = tracking ? [...picking, "bodyWeight" as const] : picking;
    saveSummaryStats(next);
    setStored(next);
    setPicking(null);
  };

  return (
    <>
      <div data-testid="summary-stats" className="gg-card gg-look-card w-full p-3.5 mb-5 flex items-stretch">
        {chosen.map((id, i) => {
          const due = id === "bodyWeight" && tracking && weightDue;
          const muted = due ? "var(--gg-a1)" : "var(--gg-text-muted)";
          return (
            <button
              key={id}
              type="button"
              data-testid={`summary-stat-${id}`}
              data-due={due || undefined}
              // The name is the visible label and value; the title adds what the tap does.
              title={id === "bodyWeight" ? "Dodaj dzisiejszą wagę" : "Zmień statystyki"}
              onClick={id === "bodyWeight" ? onAddWeight : () => setPicking(tracking ? chosen.filter((x) => x !== "bodyWeight") : chosen)}
              className={`gg-stat relative flex-1 min-w-0 num-tabular text-center cursor-pointer bg-transparent border-0 p-0 transition-transform active:scale-[0.98] ${i > 0 ? "ml-2 border-l" : ""} ${due ? "rounded-xl -my-1.5 px-2.5 py-1.5" : i > 0 ? "pl-2" : ""}`}
              style={
                due
                  ? { background: "color-mix(in srgb, var(--gg-a1) 16%, transparent)", boxShadow: "inset 0 0 0 1.5px var(--gg-a1)", borderColor: "transparent" }
                  : { borderColor: "var(--gg-border)" }
              }
            >
              {id === "bodyWeight" && (
                <span
                  aria-hidden="true"
                  data-testid="weight-add-badge"
                  className={`absolute w-[18px] h-[18px] rounded-full flex items-center justify-center text-[14px] font-bold leading-none ${due ? "top-1 right-1" : "top-0 right-0"}`}
                  style={{ background: "var(--gg-a1)", color: "var(--gg-on-accent)" }}
                >
                  +
                </span>
              )}
              <span className={`text-label font-bold block truncate ${id === "bodyWeight" ? "px-5" : ""}`} style={{ color: muted }}>
                {stats[id].label}
              </span>
              <strong className="gg-stat-value font-extrabold text-[clamp(13px,4.1vw,16px)] block truncate" style={{ color: "var(--gg-text)" }}>
                {stats[id].value}
              </strong>
              <span className={`text-label block truncate ${due ? "font-bold" : ""}`} style={{ color: muted }}>
                {stats[id].unit || "\u00a0"}
              </span>
            </button>
          );
        })}
      </div>

      <Modal isOpen={picking !== null} onClose={() => setPicking(null)} title="Wybierz statystyki" subtitle={tracking ? "Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga." : "Zaznacz 3, w kolejności na karcie"}>
        <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
          {pickable.map((id) => {
            const order = picking?.indexOf(id) ?? -1;
            const full = (picking?.length ?? 0) >= count;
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
        <Button className="mt-4" fullWidth disabled={picking?.length !== count} onClick={done}>
          Gotowe
        </Button>
      </Modal>
    </>
  );
}
