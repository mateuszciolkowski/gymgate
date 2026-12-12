import { useId, useState } from "react";
import { IconButton } from "@/components/ui";
import { parseSetInput } from "@/utils/setValidation";
import { stepSetValue } from "@/utils/setStep";
import { loadWeightStep } from "@/utils/progressionStore";
import { StepButtons } from "./StepButtons";

interface DraftSetRowProps {
  setNumber: number;
  defaultWeight: string;
  defaultReps: string;
  previousSet?: { weight: string; repetitions: number };
  onConfirm: (weight: number, reps: number) => void;
  onCancel: () => void;
}

export function DraftSetRow({
  setNumber,
  defaultWeight,
  defaultReps,
  onConfirm,
  onCancel,
}: DraftSetRowProps) {
  const weightId = useId();
  const repsId = useId();
  const [weight, setWeight] = useState(defaultWeight);
  const [reps, setReps] = useState(defaultReps);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = () => {
    const parsed = parseSetInput(weight, reps);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    onConfirm(parsed.weight, parsed.reps);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleConfirm();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <div
      className="flex flex-col gap-1.5 w-full rounded-xl p-2.5 transition-all"
      style={{
        background: "var(--gg-surface2)",
        border: "1.5px solid var(--gg-a1)",
      }}
    >
      <div className="flex items-start gap-2 w-full">
        {/* Set number badge */}
        <span
          className="w-6 text-center font-bold text-[13px] font-mono shrink-0 pt-[30px]"
          style={{ color: "var(--gg-a2)" }}
        >
          #{setNumber}
        </span>

        {/* Weight column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <label htmlFor={weightId} className="text-label font-bold uppercase tracking-wider text-center mb-1" style={{ color: "var(--gg-text-muted)" }}>
            Ciężar (kg)
          </label>
          <input
            id={weightId}
            type="number"
            value={weight}
            onChange={(e) => { setWeight(e.target.value); setError(null); }}
            onKeyDown={handleKeyDown}
            step="0.5"
            min="0"
            autoFocus
            placeholder="0"
            className="w-full px-2 py-2 rounded-xl font-barlow font-extrabold text-[18px] outline-none text-center num-tabular"
            style={{
              background: "var(--gg-surface)",
              border: "1px solid var(--gg-border-med)",
              color: "var(--gg-text)",
            }}
          />
          <StepButtons what="ciężar" unit=" kg" step={loadWeightStep()} onStep={(d) => { setWeight((v) => String(stepSetValue(v, d, 0))); setError(null); }} />
        </div>

        <span className="font-bold text-[14px] shrink-0 opacity-40 pt-[30px]" style={{ color: "var(--gg-text)" }}>
          ×
        </span>

        {/* Reps column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <label htmlFor={repsId} className="text-label font-bold uppercase tracking-wider text-center mb-1" style={{ color: "var(--gg-text-muted)" }}>
            Powtórzenia
          </label>
          <input
            id={repsId}
            type="number"
            value={reps}
            onChange={(e) => { setReps(e.target.value); setError(null); }}
            onKeyDown={handleKeyDown}
            min="1"
            placeholder="1"
            className="w-full px-2 py-2 rounded-xl font-barlow font-extrabold text-[18px] outline-none text-center num-tabular"
            style={{
              background: "var(--gg-surface)",
              border: "1px solid var(--gg-border-med)",
              color: "var(--gg-text)",
            }}
          />
          <StepButtons what="powtórzenia" step={1} onStep={(d) => { setReps((v) => String(stepSetValue(v, d, 1))); setError(null); }} />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0 pt-[19px]">
          <IconButton label="Zapisz serię" title="Zapisz serię" variant="primary" size={36} onClick={handleConfirm}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5 9-9"/>
            </svg>
          </IconButton>

          <IconButton label="Anuluj" title="Anuluj" size={32} onClick={onCancel}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </IconButton>
        </div>
      </div>

      {error && (
        <p className="text-label text-center font-semibold" style={{ color: "var(--gg-error)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
