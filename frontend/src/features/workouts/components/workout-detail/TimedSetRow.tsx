import type { ReactNode } from "react";
import { formatRest } from "@/utils/restTimer";
import { countView, GOAL_MARK, type SetCount } from "@/utils/setCount";
import { timeText, type TimeResult } from "@/utils/timedSets";
import { weightText, type WeightUnit } from "@/utils/weightUnit";
import { Button } from "@/components/ui";
import { useCountdownClock } from "./countdown";

interface TimedSetRowProps {
  setNumber: number;
  /** "Seria 2 z 3"; past the planned sets just "Seria 4". */
  limit: number;
  /** The same set of the last workout; null the first time. */
  last: TimeResult | null;
  /** The weight in kg "Stop" saves with the time. */
  weight: number;
  /** The counter of this exercise, null when it does not run. */
  count: SetCount | null;
  /** "Licz czas" opens the step with the target. Missing in a finished workout: there a time is only typed. */
  onCount?: () => void;
  /** That step while it is open, in the place of the choices. */
  step?: ReactNode;
  onStop: () => void;
  onCancel: () => void;
  onOwn: () => void;
  unit?: WeightUnit;
}

const SUB = { color: "var(--gg-text-sub)" };
const QUIET = "w-full min-h-[48px] rounded-xl flex items-center justify-center gap-2 border-0 bg-transparent text-[14px] font-semibold cursor-pointer transition-all active:scale-[0.98]";

/** The next set of an exercise measured in time (#591, ADR 128), in the place of SetChoiceRow: count it or type it. */
export function TimedSetRow({ setNumber, limit, last, weight, count, onCount, step, onStop, onCancel, onOwn, unit = "kg" }: TimedSetRowProps) {
  return (
    <div className="flex flex-col pt-3.5" style={{ borderTop: "1px solid var(--gg-border)" }} data-testid="timed-set">
      <h4 className="m-0 text-[14px] leading-5 font-bold num-tabular" style={{ color: "var(--gg-text)" }}>
        Seria {setNumber}{setNumber <= limit && ` z ${limit}`}
      </h4>
      {count ? (
        <Counter count={count} unit={unit} onStop={onStop} onCancel={onCancel} />
      ) : (
        <>
          {last && (
            <p data-testid="timed-last" className="m-0 mt-0.5 text-[13px] leading-[18px] num-tabular" style={SUB}>
              Ostatnio {timeText(last, unit)}
            </p>
          )}
          {step || <div data-testid="set-choices" data-tour="set" className="flex flex-col gap-2 mt-2.5">
            {onCount && (
              <Button size="lg" fullWidth data-testid="timed-count-open" onClick={onCount}>
                Licz czas{weight > 0 && ` · ${weightText(weight, unit)}`}
              </Button>
            )}
            <button type="button" data-testid="set-choice-own" onClick={onOwn} className={QUIET} style={SUB}>
              <svg className="gg-icon shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              Wpisz czas
            </button>
          </div>}
        </>
      )}
    </div>
  );
}

/** Up from 0:00. The bar fills towards the mark of the target; past it the counter goes on and says how much more. */
function Counter({ count, unit, onStop, onCancel }: { count: SetCount; unit: WeightUnit; onStop: () => void; onCancel: () => void }) {
  const { time, fill, over } = countView(count, useCountdownClock(count.startedAt));
  const mark = `${GOAL_MARK * 100}%`;
  return (
    <div className="flex flex-col items-center mt-1">
      <div className="relative">
        <span role="timer" data-testid="timed-count" className="block font-barlow font-extrabold text-[60px] leading-[68px] num-tabular" style={{ color: over ? "var(--gg-a2)" : "var(--gg-text)" }}>
          {time}
        </span>
        {over && (
          <span data-testid="timed-over" className="absolute left-full bottom-3 ml-2 text-[17px] leading-6 font-extrabold num-tabular" style={{ color: "var(--gg-a2)" }}>
            {over}
          </span>
        )}
      </div>
      <div className="w-full mt-1" data-testid="timed-bar">
        <div className="relative">
          <div className="h-3 rounded-full overflow-hidden" style={{ background: "var(--gg-surface3)" }}>
            <div
              className="h-full w-full origin-left transition-transform duration-300 ease-linear motion-reduce:transition-none"
              style={{ background: "var(--gg-a1)", transform: `scaleX(${fill})` }}
            />
          </div>
          <span aria-hidden="true" className="absolute -top-1 -bottom-1 w-[3px] -translate-x-1/2 rounded-full" style={{ left: mark, background: "var(--gg-text)" }} />
        </div>
        <div className="relative h-[18px] mt-2">
          <span className="absolute -translate-x-1/2 whitespace-nowrap text-[13px] leading-[18px] num-tabular" style={{ left: mark, ...SUB }}>
            cel {formatRest(count.goal)}
          </span>
        </div>
      </div>
      <Button size="lg" fullWidth className="mt-3" data-testid="timed-stop" onClick={onStop}>
        Stop
      </Button>
      {count.weight > 0 && <p className="m-0 mt-1.5 text-[12px] leading-4 num-tabular" style={SUB}>Zapisze się z ciężarem {weightText(count.weight, unit)}</p>}
      <button type="button" data-testid="timed-cancel" onClick={onCancel} className={QUIET} style={SUB}>
        Anuluj liczenie
      </button>
    </div>
  );
}
