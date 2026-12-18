import { useState } from "react";
import { weightOn } from "@/utils/bodyWeight";
import { formatNumber } from "@/utils/numberFormat";
import { daysAgo } from "@/utils/plural";
import { useBodyWeight } from "../useBodyWeight";
import { BodyWeightDialog } from "./BodyWeightDialog";
import { scaleIcon } from "./scaleIcon";

/** Row on Treningi (ADR 038): today's weight or a prompt to add it; "Historia" opens the Waga screen. Same as the app's BodyWeightCard. */
export function BodyWeightCard({ onOpenHistory }: { onOpenHistory: () => void }) {
  const { log, today, save } = useBodyWeight();
  const [open, setOpen] = useState(false);
  const latest = weightOn(log, today);
  const todayKg = latest?.date === today ? latest.kg : null;
  const primary = todayKg === null ? "Dodaj dzisiejszą wagę" : `Dziś: ${formatNumber(todayKg, 1)} kg`;
  const secondary = todayKg !== null ? "Zmień" : latest ? `Ostatnio: ${formatNumber(latest.kg, 1)} kg · ${daysAgo(latest.gapDays)}` : null;

  return (
    <>
      <div data-testid="body-weight-card" className="gg-card gg-look-card w-full p-3.5 mb-5 flex items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className="flex-1 min-w-0 flex items-center gap-3 text-left bg-transparent border-none p-0 cursor-pointer">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--gg-tag-bg)", color: "var(--gg-a2)" }}>
            {scaleIcon()}
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] font-bold truncate num-tabular" style={{ color: "var(--gg-text)" }}>{primary}</span>
            {secondary && <span className="block text-[12px] truncate num-tabular" style={{ color: "var(--gg-text-muted)" }}>{secondary}</span>}
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenHistory}
          className="hit-44 shrink-0 bg-transparent border-none cursor-pointer text-[13px] font-bold px-2"
          style={{ color: "var(--gg-a2)" }}
        >
          Historia
        </button>
      </div>
      {open && (
        <BodyWeightDialog
          initialKg={latest?.kg ?? null}
          onClose={() => setOpen(false)}
          onSave={(kg) => {
            setOpen(false);
            save({ date: today, kg });
          }}
        />
      )}
    </>
  );
}
