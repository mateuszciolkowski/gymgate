import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui";
import { parseSetInput } from "@/utils/setValidation";
import { stepSetValue } from "@/utils/setStep";
import { loadWeightStep } from "@/utils/progressionStore";
import { NumPad } from "./NumPad";
import { StepButtons } from "./StepButtons";

const NUM_PAD_HEIGHT = 248;

type Field = "weight" | "reps";

/** What a field accepts while typing; the rest is checked on save (`parseSetInput`). */
const TYPED: Record<Field, RegExp> = { weight: /^\d*,?\d*$/, reps: /^\d*$/ };

interface SetEditorProps {
  setNumber: number;
  defaultWeight: string;
  defaultReps: string;
  /** Screen-reader label of "Anuluj". */
  cancelLabel?: string;
  onConfirm: (weight: number, reps: number) => void;
  onCancel: () => void;
}

/** Inline editor of one set: the new-set draft and a saved set being edited (app SetEditor). */
export function SetEditor({
  setNumber,
  defaultWeight,
  defaultReps,
  cancelLabel = "Anuluj",
  onConfirm,
  onCancel,
}: SetEditorProps) {
  const weightId = useId();
  const repsId = useId();
  const [weight, setWeight] = useState(defaultWeight);
  const [reps, setReps] = useState(defaultReps);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState<Field | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const weightInput = useRef<HTMLInputElement>(null);
  const repsInput = useRef<HTMLInputElement>(null);
  // A touch screen gets our digits instead of the phone keyboard (#262); a mouse and a keyboard type as before.
  const [touch] = useState(() => window.matchMedia?.("(any-pointer: coarse)").matches ?? false);
  const padOpen = touch && focused !== null;

  // Room under the page, so the last exercise can also scroll above the pad.
  useEffect(() => {
    if (!padOpen) return;
    document.body.style.paddingBottom = `${NUM_PAD_HEIGHT}px`;
    root.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    return () => {
      document.body.style.paddingBottom = "";
    };
  }, [padOpen]);

  // State keeps a dot (as the API does), the field shows a comma.
  const change = (field: Field, text: string) => {
    const shown = text.replace(".", ",");
    if (!TYPED[field].test(shown)) return false;
    (field === "weight" ? setWeight : setReps)(shown.replace(",", "."));
    setError(null);
    return true;
  };

  /** Replaces the selection with `key`; without a key deletes the selection or the digit before the caret. */
  const press = (key: string) => {
    const input = focused === "weight" ? weightInput.current : repsInput.current;
    if (!input || !focused) return;
    const end = input.selectionEnd ?? input.value.length;
    let start = input.selectionStart ?? end;
    if (key === "" && start === end) start = Math.max(0, start - 1);
    let changed = false;
    flushSync(() => {
      changed = change(focused, input.value.slice(0, start) + key + input.value.slice(end));
    });
    if (changed) input.setSelectionRange(start + key.length, start + key.length);
  };

  // The whole value is selected on entry, so the first digit replaces the suggested one.
  const fieldProps = (field: Field) => ({
    type: "text",
    inputMode: touch ? ("none" as const) : ("decimal" as const),
    autoComplete: "off",
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => { setFocused(field); e.target.select(); },
    onBlur: () => setFocused(null),
    onClick: (e: React.MouseEvent<HTMLInputElement>) => e.currentTarget.select(),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { change(field, e.target.value); },
  });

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
      ref={root}
      // Buttons do not take the focus, so the pad stays and nothing moves under the finger.
      onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}
      className="flex flex-col gap-1.5 w-full rounded-xl p-2.5 transition-all"
      style={{
        scrollMarginBottom: `calc(${NUM_PAD_HEIGHT + 12}px + env(safe-area-inset-bottom))`,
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
            ref={weightInput}
            {...fieldProps("weight")}
            value={weight.replace(".", ",")}
            onKeyDown={handleKeyDown}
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
            ref={repsInput}
            {...fieldProps("reps")}
            value={reps}
            onKeyDown={handleKeyDown}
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

      </div>

      {/* Full-width save in thumb reach, at least 48 px (#206). */}
      <div className="flex gap-2">
        <Button variant="secondary" size="lg" aria-label={cancelLabel} onClick={onCancel}>
          Anuluj
        </Button>
        <Button variant="primary" size="lg" fullWidth onClick={handleConfirm}>
          Zapisz serię
        </Button>
      </div>

      {error && (
        <p className="text-label text-center font-semibold" style={{ color: "var(--gg-error)" }}>
          {error}
        </p>
      )}
      {padOpen && <NumPad height={NUM_PAD_HEIGHT} decimal={focused === "weight"} onKey={press} onBackspace={() => press("")} />}
    </div>
  );
}
