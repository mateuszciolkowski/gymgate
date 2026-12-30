import { useEffect, useLayoutEffect, useRef } from "react";
import { bounceIn, fadeIn, springIn } from "@/utils/motion";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { clientKey, type WorkoutItem } from "@/types";
import { progressParts, type PlannedItem } from "@/utils/nextExercise";
import { useCustomTimer } from "./customTimerStore";
import { useRestOffer, useRestTimer } from "./restTimerStore";
import { supersetDisplayOrder, supersetLabels } from "@/utils/superset";

interface WorkoutExerciseTabsProps {
  /** The visible exercises, sorted by `orderInWorkout`. */
  items: WorkoutItem[];
  /** The same exercises with their planned sets. */
  planned: PlannedItem[];
  current: string | null;
  onSelect: (key: string) => void;
}

const doneIcon = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Zrobione">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/** One tab per exercise in display order, a superset pair shares one. */
function tabsOf({ items, planned, current }: Omit<WorkoutExerciseTabsProps, "onSelect">) {
  const labels = supersetLabels(items);
  const parts = progressParts(planned);
  const order = supersetDisplayOrder(items);
  return order.flatMap((index, position) => {
    const label = labels[index];
    if (label?.endsWith("2")) return []; // in the tab of its pair
    const pair = label ? [index, order[position + 1]!] : [index];
    const keys = pair.map((i) => clientKey(items[i]!));
    const part = pair.reduce((sum, _, i) => sum + parts[position + i]!, 0) / pair.length;
    const sets = pair.map((i) => planned.find((x) => x.key === clientKey(items[i]!))!);
    const count = [sets.reduce((n, x) => n + Math.min(x.sets, x.target), 0), sets.reduce((n, x) => n + x.target, 0)] as const;
    const dashes = sets.map((x) => Array.from({ length: x.target }, (_, n) => n < x.sets));
    // A pair opens at its first exercise with sets left.
    const target = keys[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? keys[0]!;
    return [{ key: keys[0]!, target, number: label ? `${position + 1}-${position + 2}` : String(position + 1), count, dashes, names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: keys.includes(current ?? "") }];
  });
}

/** The exercises of a workout in progress as tabs (ADR 109): one is on the screen, a superset pair shares a tab. */
export function WorkoutExerciseTabs({ onSelect, ...rest }: WorkoutExerciseTabsProps) {
  const row = useRef<HTMLElement>(null);
  const tabs = tabsOf(rest);
  const currentTab = tabs.find((t) => t.isCurrent)?.key;
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (el) row.current!.scrollTo?.({ left: el.offsetLeft - (row.current!.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [currentTab, tabs.length]);
  // The tick of an exercise finished just now (ADR 138), not of those done before the screen opened.
  const done = tabs.filter((t) => t.part === 1).map((t) => t.key).join();
  const lastDone = useRef(done);
  useLayoutEffect(() => {
    const before = lastDone.current.split(",");
    lastDone.current = done;
    for (const key of done.split(",")) if (key && !before.includes(key)) bounceIn(row.current?.querySelector(`[data-tab-key="${key}"] .gg-exercise-tab-top svg`), 0.1, 340, 140);
  }, [done]);
  return (
    <nav ref={row} aria-label="Ćwiczenia w treningu" className="scrollbar-hide relative -mx-4 sm:-mx-5 px-4 sm:px-5 py-1 -mt-1 mb-2 flex sm:flex-wrap gap-2 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          data-testid="workout-tab"
          data-tab-key={t.key}
          aria-current={t.isCurrent || undefined}
          data-done={t.part === 1 || undefined}
          onClick={() => !t.isCurrent && onSelect(t.target)}
          className={`gg-exercise-tab${t.names.length > 1 ? " gg-exercise-tab-pair" : ""}`}
        >
          <span className="w-full flex items-center gap-1 text-[12px] font-bold num-tabular whitespace-nowrap gg-exercise-tab-top">
            {t.number}
            {t.names.length > 1 && " Superseria"}
            {t.part === 1 && doneIcon}
          </span>
          {t.names.map((name, i) => (
            <span key={i} className={`w-full text-[13px] leading-tight font-semibold ${t.names.length > 1 ? "line-clamp-2" : "line-clamp-3"}`}>{name}</span>
          ))}
          {/* One dash per planned set. */}
          <span data-testid="workout-progress-part" role="img" aria-label={`${t.count[0]} z ${t.count[1]} serii`} className="mt-auto w-full flex gap-2 pt-1 shrink-0">
            {t.dashes.map((done, i) => (
              <span key={i} className="flex-1 flex gap-[3px]">
                {done.map((d, n) => (
                  <span key={n} className="gg-set-dash" data-done={d || undefined} />
                ))}
              </span>
            ))}
          </span>
        </button>
      ))}
    </nav>
  );
}

/** Room under the exercise for what floats above the action bar: a countdown (rest and timer, one above the other), or the offer to turn the rest on. */
const CHIP_ROOM = 60;
const REST_OFFER_ROOM = 160;

/**
 * Under the exercise, within the thumb's reach: the one before and the one after it, by name (ADR 109). Each keeps its
 * half, so "Następne" never moves; it stands out once the exercise on the screen is done.
 */
export function WorkoutExerciseSteps({ onSelect, ...rest }: WorkoutExerciseTabsProps) {
  const resting = useRestTimer();
  const offered = useRestOffer();
  const timer = useCustomTimer();
  const room = (resting ? CHIP_ROOM : offered ? REST_OFFER_ROOM : 0) + (timer ? CHIP_ROOM : 0);
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  const next = useRef<HTMLDivElement>(null);
  const finishedTab = tabs[at]?.part === 1 ? tabs[at]!.key : "";
  const last = useRef({ key: tabs[at]?.key, finishedTab });
  useLayoutEffect(() => {
    const before = last.current;
    last.current = { key: tabs[at]?.key, finishedTab };
    if (!finishedTab || before.finishedTab || before.key !== finishedTab) return;
    const button = next.current?.querySelector("[data-ready]");
    void fadeIn(button, 160, 160);
    void springIn(button, "translateX(28px)", "translateX(-2px)", 340, 160);
  });
  if (at < 0 || tabs.length < 2) return <div style={{ height: room }} />;
  const step = (next: boolean) => {
    const tab = tabs[next ? at + 1 : at - 1];
    if (!tab) return null;
    const id = next ? "chevronRight" : "chevronLeft";
    return (
      <button
        type="button"
        onClick={() => onSelect(tab.target)}
        className={`gg-exercise-step${next ? " gg-exercise-step-next col-start-2" : ""}`}
        data-ready={(next && tabs[at]!.part === 1 && tab.part < 1) || undefined}
      >
        <ThemedIcon id={id} size={18} className="shrink-0">
          <svg className="gg-icon shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={next ? "M9 18l6-6-6-6" : "M15 18l-6-6 6-6"} />
          </svg>
        </ThemedIcon>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className={`flex items-center gap-1.5 text-[12px] ${next ? "justify-end" : ""}`} style={{ color: "var(--gg-text-muted)" }}>
            {next ? "Następne" : "Poprzednie"}
            {tab.part === 1 && doneIcon}
          </span>
          {tab.names.map((name, i) => (
            <span key={i} className="text-[14px] leading-tight font-bold line-clamp-2">{name}</span>
          ))}
        </span>
      </button>
    );
  };
  return (
    <div ref={next} className="mt-3 grid grid-cols-2 gap-2" style={{ marginBottom: room }}>
      {step(false)}
      {step(true)}
    </div>
  );
}
