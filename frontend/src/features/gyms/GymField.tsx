import { useId, useState } from "react";
import type { GymChoice } from "@/utils/gyms";
import { GymPicker } from "./GymPicker";

/** "Siłownia" in the workout forms: shows the chosen gym and unfolds the picker in place, like the plan field. */
export function GymField({ value, onChange }: { value: GymChoice; onChange: (choice: GymChoice) => void }) {
  const [open, setOpen] = useState(false);
  const labelId = useId();
  return (
    <div className="min-w-0">
      <span id={labelId} className="block text-[11px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--gg-text-sub)" }}>
        Siłownia <span className="text-[10px] font-normal normal-case opacity-60">(opcjonalnie)</span>
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${labelId}-value`}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-3 rounded-xl text-[14px] flex justify-between items-center gap-2 cursor-pointer transition-all"
        style={{
          background: "var(--gg-surface2)",
          border: open ? "1px solid var(--gg-a1)" : "1px solid var(--gg-border)",
          color: value.gymName ? "var(--gg-text)" : "var(--gg-text-muted)",
        }}
      >
        <span id={`${labelId}-value`} className="truncate">{value.gymName || "Wybierz siłownię"}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)", flexShrink: 0, transform: open ? "rotate(180deg)" : undefined }}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (
        <GymPicker
          value={value}
          onPick={(choice) => {
            onChange(choice);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
