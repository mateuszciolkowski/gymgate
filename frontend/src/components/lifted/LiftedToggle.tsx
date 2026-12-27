import { useState } from "react";
import { bigWeight } from "@/utils/liftedKg";
import { LiftedPicture } from "./LiftedPicture";

/** Quiet button in the summary of a finished workout; the comparison opens under it (#598, ADR 119). Nothing without load. */
export function LiftedToggle({ kg }: { kg: number }) {
  const [open, setOpen] = useState(false);
  if (kg <= 0) return null;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-12 px-4 flex items-center gap-2 rounded-2xl text-[14px] font-semibold cursor-pointer"
        style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", color: "var(--gg-text)" }}
      >
        <span className="flex-1 text-left">Podniesione kilogramy</span>
        <span className="num-tabular" style={{ color: "var(--gg-text-sub)" }}>{bigWeight(kg, "kg")}</span>
        <svg className="gg-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (
        <div className="mt-2 rounded-2xl p-4" style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}>
          <LiftedPicture kg={kg} unit="kg" />
        </div>
      )}
    </div>
  );
}
