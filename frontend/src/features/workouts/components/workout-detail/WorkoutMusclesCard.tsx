import { useState } from "react";
import { MuscleMap } from "@/components/muscles/MuscleMap";
import { formatNumber } from "@/utils/numberFormat";
import { muscleLoad } from "@/utils/muscleLoad";
import type { WorkoutItem } from "@/types";

/** "Partie mięśni" in the workout (#147): one line with the most trained groups, the body map after a tap. Hidden until a set is logged. */
export function WorkoutMusclesCard({ items }: { items: WorkoutItem[] }) {
  const [open, setOpen] = useState(false);
  const load = muscleLoad(items);
  if (load.groups.length === 0) return null;
  return (
    <div className="mb-4 rounded-2xl" style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-11 px-4 py-2.5 flex items-center gap-3 bg-transparent border-none cursor-pointer text-left"
      >
        <span className="text-[13px] font-bold shrink-0" style={{ color: "var(--gg-text)" }}>Partie mięśni</span>
        <span className="flex-1 min-w-0 truncate text-[12px] text-right num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          {!open && load.groups.slice(0, 3).map((g) => `${g.label} ${formatNumber(g.sets)}`).join(" · ")}
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }}>
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
      {open && <div className="px-4 pb-4 pt-1"><MuscleMap load={load} /></div>}
    </div>
  );
}
