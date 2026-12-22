import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui";
import { parseSetInput } from "@/utils/setValidation";
import { isTypedSetValue, pressPadKey, stepSetValue } from "@/utils/setStep";
import { fromKg, stepWeight, toKg, unitStep, weightText, type WeightUnit } from "@/utils/weightUnit";
import { formatNumber } from "@/utils/numberFormat";
import { loadWeightStep } from "@/utils/progressionStore";
import { NumPad } from "./NumPad";
import { StepField } from "./StepField";
import { UnitSwitch } from "./UnitSwitch";

const NUM_PAD_HEIGHT = 224;

type Field = "weight" | "reps";

interface SetEditorProps {
  setNumber: number;
  defaultWeight: string;
  defaultReps: string;
  /** Screen-reader label of "Anuluj". */
  cancelLabel?: string;
  /** Bodyweight exercise (ADR 039): the field holds the added load only; 0 = body weight only. */
  bodyweight?: boolean;
  /** Last time's values, for a new set with an empty weight: shown in grey, and the −/+ buttons count from the weight (ADR 076). */
  hint?: { weight: string; reps: string } | null;
  /** How this machine is measured (ADR 085). Weights come in and go out in kg; only this editor shows the unit. */
  unit?: WeightUnit;
  /** "kg | lb" beside the title; without it there is no switch. */
  onUnitChange?: (unit: WeightUnit) => void;
  /** A saved set: "Usuń serię" under the buttons. */
  onDelete?: () => void;
  onConfirm: (weight: number, reps: number) => void;
  onCancel: () => void;
}

/** Inline editor of one set: the new-set draft and a saved set being edited (app SetEditor). */
export function SetEditor({
  setNumber,
  defaultWeight,
  defaultReps,
  cancelLabel = "Anuluj",
  bodyweight = false,
  hint = null,
  unit = "kg",
  onUnitChange,
  onDelete,
  onConfirm,
  onCancel,
}: SetEditorProps) {
  const weightId = useId();
  const repsId = useId();
  const inUnit = (kg: string, u: WeightUnit) => (kg.trim() === "" ? "" : String(fromKg(Number(kg), u)));
  const [weight, setWeight] = useState(() => inUnit(defaultWeight, unit));
  // Where the number comes from: a typed one stays when the unit changes, any other is converted; an untouched one is saved as it was.
  const [origin, setOrigin] = useState<"given" | "stepped" | "typed">("given");
  const [shownUnit, setShownUnit] = useState(unit);
  if (unit !== shownUnit) {
    setShownUnit(unit);
    if (weight.trim() !== "" && origin !== "typed") setWeight(inUnit(origin === "given" ? defaultWeight : String(toKg(Number(weight), shownUnit)), unit));
  }
  const [reps, setReps] = useState(defaultReps);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState<Field | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const weightInput = useRef<HTMLInputElement>(null);
  const repsInput = useRef<HTMLInputElement>(null);
  // A touch screen gets our digits instead of the phone keyboard (#262); a mouse and a keyboard type as before.
  const [touch] = useState(() => window.matchMedia?.("(any-pointer: coarse)").matches ?? false);
  const hintWeight = hint && Number(hint.weight) > 0 ? inUnit(hint.weight, unit) : null;
  const padOpen = touch && focused !== null;

  // Room under the content, so the last exercise can also scroll above the pad. It goes on the element that scrolls
  // (MainLayout's <main>); the body does not scroll, so padding it gave no room (#345). The action bar is hidden
  // while a field has focus, so its scroll padding is dropped meanwhile (the editor's scroll margin covers the pad).
  useEffect(() => {
    if (!padOpen) return;
    const scroller = root.current?.closest("main") ?? document.body;
    const { paddingBottom, scrollPaddingBottom } = scroller.style;
    scroller.style.paddingBottom = `calc(${NUM_PAD_HEIGHT + 12}px + env(safe-area-inset-bottom, 0px))`;
    scroller.style.scrollPaddingBottom = "0px";
    root.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    return () => {
      scroller.style.paddingBottom = paddingBottom;
      scroller.style.scrollPaddingBottom = scrollPaddingBottom;
    };
  }, [padOpen]);

  // State keeps a dot (as the API does), the field shows a comma.
  const change = (field: Field, text: string) => {
    const shown = text.replace(".", ",");
    if (!isTypedSetValue(shown, field === "weight")) return;
    (field === "weight" ? setWeight : setReps)(shown.replace(",", "."));
    if (field === "weight") setOrigin("typed");
    setError(null);
  };

  const press = (key: string) => {
    const input = focused === "weight" ? weightInput.current : repsInput.current;
    if (!input || !focused) return;
    const end = input.selectionEnd ?? input.value.length;
    const next = pressPadKey(input.value, key, input.selectionStart ?? end, end, focused === "weight");
    if (!next) return;
    flushSync(() => change(focused, next.text));
    input.setSelectionRange(next.caret, next.caret);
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
    // The grey weight is only a hint: it is never saved unless the user picks it.
    if (hintWeight && weight.trim() === "") {
      setError(`Wpisz ciężar. Szare ${formatNumber(hintWeight)} ${unit} to wynik z ostatniego razu.`);
      return;
    }
    const parsed = parseSetInput(weight, reps);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    onConfirm(origin === "given" ? Number(defaultWeight) : toKg(parsed.weight, unit), parsed.reps);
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
      className="flex flex-col gap-2 w-full py-2"
      style={{
        scrollMarginBottom: `calc(${NUM_PAD_HEIGHT + 12}px + env(safe-area-inset-bottom))`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="m-0 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>
          Seria {setNumber}
        </h4>
        {unit === "lb" && Number(weight) > 0 && (
          <span data-testid="weight-in-kg" className="text-label mr-auto num-tabular" style={{ color: "var(--gg-text-muted)" }}>
            W historii: {weightText(toKg(Number(weight), "lb"), "kg")}
          </span>
        )}
        {onUnitChange && <UnitSwitch unit={unit} onChange={onUnitChange} />}
      </div>

      {/* Side by side; one under the other where a value would not fit between the buttons. */}
      <div className="flex flex-wrap gap-2 w-full">
        <div className="flex-1 min-w-[140px]">
          <label htmlFor={weightId} className="block text-label font-semibold mb-1" style={{ color: "var(--gg-text-sub)" }}>
            {bodyweight ? `+ obciążenie (${unit})` : `Ciężar (${unit})`}
          </label>
          <StepField what="ciężar" unit={` ${unit}`} step={unitStep(loadWeightStep(), unit)} onStep={(d) => { setOrigin((o) => (o === "typed" ? o : "stepped")); setWeight((v) => String(stepWeight(v, d, hintWeight ?? "", unit))); setError(null); }}>
            <input
              id={weightId}
              ref={weightInput}
              {...fieldProps("weight")}
              value={weight.replace(".", ",")}
              onKeyDown={handleKeyDown}
              autoFocus
              placeholder={hintWeight ? formatNumber(hintWeight) : "0"}
              className="flex-1 min-w-0 w-0 px-0.5 border-none font-barlow font-extrabold text-[18px] outline-none text-center num-tabular"
              style={{ background: "transparent", color: "var(--gg-text)" }}
            />
          </StepField>
        </div>

        <div className="flex-1 min-w-[140px]">
          <label htmlFor={repsId} className="block text-label font-semibold mb-1" style={{ color: "var(--gg-text-sub)" }}>
            Powtórzenia
          </label>
          <StepField what="powtórzenia" step={1} onStep={(d) => { setReps((v) => String(stepSetValue(v, d, 1))); setError(null); }}>
            <input
              id={repsId}
              ref={repsInput}
              {...fieldProps("reps")}
              value={reps}
              onKeyDown={handleKeyDown}
              placeholder="1"
              className="flex-1 min-w-0 w-0 px-0.5 border-none font-barlow font-extrabold text-[18px] outline-none text-center num-tabular"
              style={{ background: "transparent", color: "var(--gg-text)" }}
            />
          </StepField>
        </div>
      </div>

      {hintWeight && (
        <p className="text-label m-0" style={{ color: "var(--gg-text-muted)" }}>
          Ostatnio: {formatNumber(hintWeight)} {unit} × {hint!.reps}. Przyciski −/+ liczą od tego ciężaru.
        </p>
      )}

      {/* Full-width save in thumb reach, at least 48 px (#206). */}
      <div className="flex gap-2">
        <Button variant="secondary" size="lg" aria-label={cancelLabel} onClick={onCancel}>
          Anuluj
        </Button>
        <Button variant="primary" size="lg" fullWidth onClick={handleConfirm}>
          Zapisz serię
        </Button>
      </div>

      {onDelete && (
        <Button variant="ghost" fullWidth style={{ color: "var(--gg-error)" }} onClick={onDelete}>
          Usuń serię
        </Button>
      )}

      {error && (
        <p className="text-label text-center font-semibold" style={{ color: "var(--gg-error)" }}>
          {error}
        </p>
      )}
      {padOpen && <NumPad height={NUM_PAD_HEIGHT} decimal={focused === "weight"} onKey={press} onBackspace={() => press("")} />}
    </div>
  );
}
