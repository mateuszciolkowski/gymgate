import { useMemo, useState } from "react";
import { LiftedPicture } from "@/components/lifted/LiftedPicture";
import { Modal } from "@/components/ui";
import { bigWeight, liftedTotals } from "@/utils/liftedKg";
import type { WeightUnit } from "@/utils/weightUnit";

/** Quiet row under the numbers of "Statystyki"; opens the comparison for this month and for everything (#598, ADR 119). */
export function LiftedButton({ workouts, unit }: { workouts: Parameters<typeof liftedTotals>[0]; unit: WeightUnit }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(false);
  const totals = useMemo(() => liftedTotals(workouts, new Date()), [workouts]);
  if (totals.all <= 0) return null;
  const kg = month ? totals.month : totals.all;
  return (
    <>
      <button
        type="button"
        data-testid="open-lifted"
        onClick={() => setOpen(true)}
        className="hit-44 -mt-3 mb-5 w-full flex items-center justify-between gap-3 px-1 py-2 text-left cursor-pointer bg-transparent border-0"
      >
        <span className="text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>Podniesione kilogramy</span>
        <span className="text-[13px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>{bigWeight(totals.all, unit)} <span aria-hidden="true">›</span></span>
      </button>
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Podniesione kilogramy" subtitle="Ciężar × powtórzenia, razem" maxWidth="sm">
          {totals.month > 0 && (
            <div className="gg-tabs gg-tabs-soft flex mb-6">
              {[false, true].map((m) => (
                <button key={String(m)} type="button" aria-pressed={month === m} onClick={() => setMonth(m)} className="gg-tab flex-1 min-h-11 text-[13px] font-bold cursor-pointer">
                  {m ? "Ten miesiąc" : "Od początku"}
                </button>
              ))}
            </div>
          )}
          <LiftedPicture kg={kg} unit={unit} />
        </Modal>
      )}
    </>
  );
}
