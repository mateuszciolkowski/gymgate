import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui";
import { goalFieldError, MIN_GOAL_SECONDS, pressTimeKey, secondsToDigits, stepTime, TIME_STEP, timeDigits, timeFieldSeconds, timeFieldText } from "@/utils/setCount";
import { NumPad } from "./NumPad";
import { saveSetGoal } from "./setCountStore";
import { HoldButton } from "./StepField";

interface TimedGoalStepProps {
  /** The target in seconds to open with. */
  goal: number;
  workoutId: string;
  exerciseId: string;
  onStart: (seconds: number) => void;
  onCancel: () => void;
}

/** After "Licz czas" (#591, ADR 128): the target time first, in the same card; only "Start" counts. */
export function TimedGoalStep({ goal, workoutId, exerciseId, onStart, onCancel }: TimedGoalStepProps) {
  const id = useId();
  const [digits, setDigits] = useState(() => secondsToDigits(goal));
  const [typing, setTyping] = useState(false);
  // The whole value is selected on entry, so the first key replaces it.
  const [selected, setSelected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Our digits instead of the phone keyboard, as in the set editor (#262).
  const [touch] = useState(() => window.matchMedia?.("(any-pointer: coarse)").matches ?? false);

  const change = (next: string) => {
    setDigits(next);
    setSelected(false);
    setError(null);
  };
  // From the value at that moment: a held button fires on with the function it started with.
  const step = (delta: number) => {
    setDigits((d) => stepTime(d, delta, MIN_GOAL_SECONDS));
    setError(null);
  };
  // Kept on the device, so a reload or another screen does not lose the target.
  useEffect(() => {
    if (!goalFieldError(digits)) saveSetGoal(workoutId, exerciseId, timeFieldSeconds(digits));
  }, [digits, workoutId, exerciseId]);
  const start = () => {
    const problem = goalFieldError(digits);
    if (problem) setError(problem);
    else onStart(timeFieldSeconds(digits));
  };

  return (
    <div
      data-testid="timed-goal-step"
      className="flex flex-col mt-2"
      // Buttons do not take the focus, so nothing moves under the finger while the digits are open.
      onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}
    >
      <label htmlFor={id} className="text-[13px] leading-[18px] font-semibold text-center" style={{ color: "var(--gg-text-sub)" }}>
        Cel (min:s)
      </label>
      <div className="gg-input self-center w-[216px] h-[80px] mt-2 rounded-2xl overflow-hidden" style={{ background: "var(--gg-bg)", border: `2px solid ${typing ? "var(--gg-a1)" : "var(--gg-border)"}` }}>
        <input
          id={id}
          data-testid="timed-goal"
          type="text"
          inputMode={touch ? "none" : "numeric"}
          autoComplete="off"
          value={timeFieldText(digits)}
          placeholder="0:00"
          onFocus={(e) => { setTyping(true); setSelected(true); e.target.select(); }}
          onClick={(e) => { setSelected(true); e.currentTarget.select(); }}
          onBlur={() => setTyping(false)}
          onChange={(e) => change(timeDigits(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") start();
            if (e.key === "Escape") onCancel();
          }}
          className="gg-set-input w-full h-full p-0 border-none text-center font-barlow font-extrabold text-[60px] num-tabular outline-none"
          style={{ background: "transparent", color: "var(--gg-text)" }}
        />
      </div>
      {error && <p role="alert" className="m-0 mt-1 text-[13px] text-center font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
      <div className="mt-2">
        {typing && touch ? (
          <NumPad decimal={false} onKey={(key) => change(pressTimeKey(digits, key, selected))} onBackspace={() => change(pressTimeKey(digits, "", selected))} />
        ) : (
          <div className="flex gap-2 w-[216px] mx-auto">
            <HoldButton label={`Zmniejsz cel o ${TIME_STEP} s`} text={`−${TIME_STEP} s`} onFire={() => step(-TIME_STEP)} />
            <HoldButton label={`Zwiększ cel o ${TIME_STEP} s`} text={`+${TIME_STEP} s`} onFire={() => step(TIME_STEP)} />
          </div>
        )}
      </div>
      <Button size="lg" fullWidth className="mt-4" data-testid="timed-start" onClick={start}>
        Start
      </Button>
      <button
        type="button"
        data-testid="timed-goal-cancel"
        onClick={onCancel}
        className="w-full min-h-[48px] rounded-xl border-0 bg-transparent text-[14px] font-semibold cursor-pointer transition-all active:scale-[0.98]"
        style={{ color: "var(--gg-text-sub)" }}
      >
        Anuluj
      </button>
    </div>
  );
}
