import { useEffect, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@/components/ui";
import { useBackLayer } from "@/hooks/useBackLayer";
import { formatNumber } from "@/utils/numberFormat";
import { pressTimeKey, secondsToDigits, stepTime, TIME_STEP, timeDigits, timeFieldError, timeFieldSeconds, timeFieldText } from "@/utils/setCount";
import { emptyWeightError, parseSetInput } from "@/utils/setValidation";
import { isTypedSetValue, pressPadKey, stepSetValue } from "@/utils/setStep";
import { fromKg, stepWeight, toKg, unitStep, weightText, type WeightUnit } from "@/utils/weightUnit";
import { loadWeightStep } from "@/utils/progressionStore";
import { NumPad } from "./NumPad";
import { ReservePicker } from "./ReservePicker";
import { StepField } from "./StepField";
import { UnitSwitch } from "./UnitSwitch";

/** Editors open now (a set can be tapped while another is being typed): the first makes the room, the last gives it back. */
let openPanels = 0;
let giveRoomBack = () => {};

type Field = "weight" | "reps";

interface SetEditorProps {
  setNumber: number;
  defaultWeight: string;
  defaultReps: string;
  /** Screen-reader label of "Anuluj". */
  cancelLabel?: string;
  /** Bodyweight exercise (ADR 039): the field holds the added load only; 0 = body weight only. */
  bodyweight?: boolean;
  /** A set done for time (#591): seconds in the place of repetitions, in `defaultReps` and `onConfirm`; the weight may stay empty. */
  timed?: boolean;
  /** How this machine is measured (ADR 085). Weights come in and go out in kg; only this editor shows the unit. */
  unit?: WeightUnit;
  /** "kg | lb" in the panel; without it there is no switch. */
  onUnitChange?: (unit: WeightUnit) => void;
  /** A saved set: "Usuń serię" under the save. */
  onDelete?: () => void;
  /** The switch "Rozgrzewka" (ADR 154) and how it starts; without it there is no switch. */
  warmUp?: boolean;
  /** Repetitions left in reserve (ADR 157) and how it starts, in a saved set; without it there is no choice. */
  reserve?: number | null;
  onConfirm: (weight: number, reps: number, warmUp?: boolean, reserve?: number | null) => void;
  onCancel: () => void;
}

/**
 * Editor of one set, the new-set draft and a saved set being edited (ADR 094, app SetEditor): a row in the list with the
 * values as they change, and one panel at the bottom of the screen with the fields, the steps, the digits and the save.
 */
export function SetEditor({
  setNumber,
  defaultWeight,
  defaultReps,
  cancelLabel = "Anuluj",
  bodyweight = false,
  timed = false,
  unit = "kg",
  onUnitChange,
  onDelete,
  warmUp,
  reserve,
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
  // Switching there and back gives the same number: 62,5 kg is 137,8 lb, which alone would come back as 62,51.
  const [converted, setConverted] = useState<{ from: string; to: string } | null>(null);
  if (unit !== shownUnit) {
    setShownUnit(unit);
    if (weight.trim() !== "" && origin !== "typed") {
      const next = converted?.to === weight ? converted.from : inUnit(origin === "given" ? defaultWeight : String(toKg(Number(weight), shownUnit)), unit);
      setConverted({ from: weight, to: next });
      setWeight(next);
    }
  }
  // Seconds are kept as the digits typed: "130" is 1:30.
  const [reps, setReps] = useState(() => (timed ? secondsToDigits(Number(defaultReps)) : defaultReps));
  const shownReps = timed ? timeFieldText(reps) : reps;
  const [isWarmUp, setIsWarmUp] = useState(warmUp ?? false);
  const [left, setLeft] = useState(reserve ?? null);
  const title = isWarmUp ? "Rozgrzewka" : `Seria ${setNumber}`;
  const [error, setError] = useState<string | null>(null);
  // The field the digits go to; it stays when the focus leaves the panel.
  const [active, setActive] = useState<Field>(timed ? "reps" : "weight");
  const [frame] = useState(() => document.querySelector("main")?.parentElement ?? document.body);
  const row = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const weightInput = useRef<HTMLInputElement>(null);
  const repsInput = useRef<HTMLInputElement>(null);
  // A touch screen gets our digits instead of the phone keyboard (#262); a mouse and a keyboard type as before.
  const [touch] = useState(() => window.matchMedia?.("(any-pointer: coarse)").matches ?? false);
  useBackLayer(true, onCancel, "inner");

  // Room under the content, so the row can also scroll above the panel. It goes on the element that scrolls
  // (MainLayout's <main>); the body does not scroll, so padding it gave no room (#345).
  useEffect(() => {
    const scroller = row.current?.closest<HTMLElement>("[data-scroller], main") ?? document.body;
    if (openPanels++ === 0) {
      const { paddingBottom, scrollPaddingBottom } = scroller.style;
      giveRoomBack = () => Object.assign(scroller.style, { paddingBottom, scrollPaddingBottom });
    }
    const reveal = () => {
      const room = `${(panel.current?.offsetHeight ?? 0) + 12}px`;
      scroller.style.paddingBottom = room;
      scroller.style.scrollPaddingBottom = "0px";
      if (!row.current) return;
      row.current.style.scrollMarginBottom = room;
      row.current.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    };
    reveal();
    // Again when the panel or the page changes size: the error line, a banner above (#479).
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reveal);
    if (panel.current) observer?.observe(panel.current);
    observer?.observe(scroller);
    return () => {
      observer?.disconnect();
      if (--openPanels === 0) giveRoomBack();
    };
  }, []);

  // State keeps a dot (as the API does), the field shows a comma.
  const change = (field: Field, text: string) => {
    if (timed && field === "reps") {
      setReps(timeDigits(text));
      setError(null);
      return;
    }
    const shown = text.replace(".", ",");
    if (!isTypedSetValue(shown, field === "weight")) return;
    (field === "weight" ? setWeight : setReps)(shown.replace(",", "."));
    if (field === "weight") setOrigin("typed");
    setError(null);
  };

  const press = (key: string) => {
    const input = active === "weight" ? weightInput.current : repsInput.current;
    if (!input) return;
    const end = input.selectionEnd ?? input.value.length;
    if (timed && active === "reps") {
      const all = end > 0 && input.selectionStart === 0 && end === input.value.length;
      flushSync(() => { setReps((d) => pressTimeKey(d, key, all)); setError(null); });
      input.setSelectionRange(input.value.length, input.value.length);
      return;
    }
    const next = pressPadKey(input.value, key, input.selectionStart ?? end, end, active === "weight");
    if (!next) return;
    flushSync(() => change(active, next.text));
    input.setSelectionRange(next.caret, next.caret);
  };

  // The whole value is selected on entry, so the first digit replaces the suggested one.
  const fieldProps = (field: Field) => ({
    type: "text",
    inputMode: touch ? ("none" as const) : ("decimal" as const),
    autoComplete: "off",
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => { setActive(field); e.target.select(); },
    onClick: (e: React.MouseEvent<HTMLInputElement>) => e.currentTarget.select(),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { change(field, e.target.value); },
  });

  const handleConfirm = () => {
    const missing = emptyWeightError(weight, bodyweight || timed);
    if (missing) {
      setError(missing);
      weightInput.current?.focus();
      return;
    }
    const parsed = parseSetInput(weight, timed ? "1" : reps);
    const problem = parsed.ok ? timed && timeFieldError(reps) : parsed.message;
    if (!parsed.ok || problem) {
      setError(problem || null);
      return;
    }
    const kg = origin === "given" ? Number(defaultWeight) : toKg(parsed.weight, unit);
    const value = timed ? timeFieldSeconds(reps) : parsed.reps;
    if (reserve !== undefined) onConfirm(kg, value, warmUp === undefined ? undefined : isWarmUp, left);
    else if (warmUp === undefined) onConfirm(kg, value);
    else onConfirm(kg, value, isWarmUp);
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

  const inputClass = "gg-set-input w-full h-full px-1 border-none font-barlow font-extrabold text-[length:clamp(28px,4.3dvh,36px)] outline-none text-center num-tabular";
  const inputStyle = { background: "transparent", color: "var(--gg-text)" };

  // In a portal to the app's frame: over the bottom bar, under the drawer, and inside the phone shape on a computer.
  // React events still bubble to that card, so pointerdown stops here and a slide over the keys does not swipe it.
  const bottomPanel = createPortal(
    <div
      ref={panel}
      role="group"
      aria-label={title}
      data-testid="set-panel"
      onPointerDown={(e) => e.stopPropagation()}
      // Buttons do not take the focus, so nothing moves under the finger.
      onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}
      className="absolute inset-x-0 bottom-0 z-[36] overflow-y-auto"
      style={{
        maxHeight: "calc(100% - env(safe-area-inset-top, 0px))",
        background: "var(--gg-surface)",
        borderTop: "1px solid var(--gg-border-med)",
        borderRadius: "24px 24px 0 0",
        boxShadow: "var(--gg-shadow-elevated)",
        paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* On a phone held sideways the digits stand next to the fields: one column would be taller than the screen. */}
      <div className="mx-auto max-w-xl px-4 pt-2 flex flex-col gap-2.5 low:max-w-3xl low:grid low:grid-cols-2 low:gap-x-6 low:content-start">
        <div className="low:col-span-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-h-11">
          <button type="button" aria-label={cancelLabel} onClick={onCancel} className="justify-self-start min-h-11 px-1 text-[15px] font-semibold bg-transparent border-none cursor-pointer" style={{ color: "var(--gg-text-sub)" }}>
            Anuluj
          </button>
          <div className="text-center">
            <h4 className="m-0 text-[16px] leading-5 font-bold" style={{ color: "var(--gg-text)" }}>{title}</h4>
            {unit === "lb" && Number(weight) > 0 && (
              <span data-testid="weight-in-kg" className="block text-label num-tabular" style={{ color: "var(--gg-text-muted)" }}>
                W historii: {weightText(toKg(Number(weight), "lb"), "kg")}
              </span>
            )}
          </div>
          <div className="justify-self-end">{onUnitChange && <UnitSwitch unit={unit} onChange={onUnitChange} />}</div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StepField
            htmlFor={weightId}
            label={bodyweight ? `+ obciążenie (${unit})` : `Ciężar (${unit})`}
            active={active === "weight"}
            what="ciężar"
            unit={` ${unit}`}
            step={unitStep(loadWeightStep(), unit)}
            onStep={(d) => { setOrigin((o) => (o === "typed" ? o : "stepped")); setWeight((v) => String(stepWeight(v, d, "", unit))); setError(null); }}
          >
            <input
              id={weightId}
              ref={weightInput}
              {...fieldProps("weight")}
              value={weight.replace(".", ",")}
              onKeyDown={handleKeyDown}
              autoFocus={!timed}
              placeholder={bodyweight || timed ? "0" : "?"}
              className={inputClass}
              style={inputStyle}
            />
          </StepField>
          <StepField
            htmlFor={repsId}
            label={timed ? "Czas (min:s)" : "Powtórzenia"}
            active={active === "reps"}
            what={timed ? "czas" : "powtórzenia"}
            step={timed ? TIME_STEP : 1}
            unit={timed ? " s" : ""}
            onStep={(d) => { setReps((v) => (timed ? stepTime(v, d) : String(stepSetValue(v, d, 1)))); setError(null); }}
          >
            <input
              id={repsId}
              ref={repsInput}
              {...fieldProps("reps")}
              value={shownReps}
              onKeyDown={handleKeyDown}
              autoFocus={timed}
              placeholder={timed ? "0:00" : "1"}
              className={inputClass}
              style={inputStyle}
            />
          </StepField>
        </div>

        {warmUp !== undefined && (
          <button type="button" role="switch" aria-checked={isWarmUp} data-testid="set-warm-up" onClick={() => setIsWarmUp((on) => !on)} className="w-full min-h-11 px-1 flex items-center justify-between gap-3 bg-transparent border-none cursor-pointer text-left">
            <span className="text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>
              Rozgrzewka
              <span className="block text-[12px] font-normal" style={{ color: "var(--gg-text-sub)" }}>Nie liczy się do wyników</span>
            </span>
            <span aria-hidden="true" className="shrink-0 w-12 h-7 rounded-full p-1 transition-colors" style={{ background: isWarmUp ? "var(--gg-a1)" : "var(--gg-surface3, var(--gg-surface2))", border: isWarmUp ? "1px solid var(--gg-a1)" : "1px solid var(--gg-border-med)" }}>
              <span className="block w-[18px] h-[18px] rounded-full transition-transform" style={{ background: isWarmUp ? "var(--gg-on-accent)" : "var(--gg-text-sub)", transform: isWarmUp ? "translateX(20px)" : "none" }} />
            </span>
          </button>
        )}

        {reserve !== undefined && !isWarmUp && (
          <div className="grid grid-cols-[auto_1fr] items-center gap-3 px-1">
            <span className="text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>W zapasie</span>
            <ReservePicker value={left} onPick={setLeft} />
          </div>
        )}

        {error && (
          <p role="alert" className="m-0 text-[13px] text-center font-semibold" style={{ color: "var(--gg-error)" }}>
            {error}
          </p>
        )}

        {touch && (
          <div className="low:col-start-2 low:row-start-2 low:row-span-4">
            <NumPad decimal={active === "weight"} onKey={press} onBackspace={() => press("")} />
          </div>
        )}

        {/* Full width in thumb reach (#206). */}
        <Button variant="primary" size="lg" fullWidth onClick={handleConfirm}>
          Zapisz serię
        </Button>
        {onDelete && (
          <Button variant="ghost" fullWidth style={{ color: "var(--gg-error)" }} onClick={onDelete}>
            Usuń serię
          </Button>
        )}
      </div>
    </div>,
    frame,
  );

  return (
    <div
      ref={row}
      data-testid="set-in-editor"
      aria-hidden="true"
      className="flex items-center gap-2.5 min-h-[48px] px-3 rounded-xl num-tabular"
      style={{ background: "var(--gg-record-bg)", color: "var(--gg-text)" }}
    >
      <span className="flex-1 text-[14px] font-semibold" style={{ color: "var(--gg-a2)" }}>{title}</span>
      {(!timed || Number(weight) > 0) && (
        <>
          <span className="font-barlow font-extrabold text-[17px]">{weight.trim() === "" ? (bodyweight ? "0" : "?") : formatNumber(Number(weight))}</span>
          <span className="text-[13px] font-medium" style={{ color: "var(--gg-text-muted)" }}>{unit} {timed ? "·" : "×"}</span>
        </>
      )}
      <span className="font-barlow font-extrabold text-[17px]">{shownReps.trim() || "?"}</span>
      {bottomPanel}
    </div>
  );
}
