import { useEffect, useRef } from "react";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { clientKey, type WorkoutItem } from "@/types";
import { progressParts, type PlannedItem } from "@/utils/nextExercise";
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

/** Three states, told apart without colour too: a filled number is now, "✓" is done, an empty circle is to do. */
function TabMark({ number, state, done }: { number: string; state: "now" | "done" | "todo"; done: boolean }) {
  return <span className={`gg-tab-mark gg-tab-mark-${state}`}>{done ? doneIcon : number}</span>;
}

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
    // A pair opens at its first exercise with sets left.
    const target = keys[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? keys[0]!;
    return [{ key: keys[0]!, target, number: label ? `${position + 1}–${position + 2}` : String(position + 1), count, names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: keys.includes(current ?? "") }];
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
  return (
    <nav ref={row} aria-label="Ćwiczenia w treningu" className="scrollbar-hide relative -mx-4 sm:-mx-5 px-4 sm:px-5 py-1 -mt-1 mb-2 flex sm:flex-wrap gap-2 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          data-testid="workout-tab"
          aria-current={t.isCurrent || undefined}
          data-done={t.part === 1 || undefined}
          onClick={() => !t.isCurrent && onSelect(t.target)}
          className={`gg-exercise-tab${t.names.length > 1 ? " gg-exercise-tab-pair" : ""}`}
        >
          <span className="w-full flex items-center gap-1.5 text-[12px] font-bold num-tabular whitespace-nowrap">
            <TabMark number={t.number} state={t.isCurrent ? "now" : t.part === 1 ? "done" : "todo"} done={t.part === 1} />
            {[t.part === 1 && t.number, t.names.length > 1 && "Superseria"].filter(Boolean).join(" ")}
            <span role="img" aria-label={`${t.count[0]} z ${t.count[1]} serii`} className="ml-auto font-semibold">{t.count.join("/")}</span>
          </span>
          {t.names.map((name, i) => (
            <span key={i} className={`w-full text-[13px] leading-tight font-semibold ${t.names.length > 1 ? "line-clamp-2" : "line-clamp-3"}`}>{name}</span>
          ))}
          <span aria-hidden="true" className="mt-auto w-full h-1 shrink-0 rounded-full overflow-hidden" style={{ background: "var(--gg-surface3)" }}>
            <span data-testid="workout-progress-part" className="block h-full rounded-full transition-all" style={{ width: `${t.part * 100}%`, background: "var(--gg-a1)" }} />
          </span>
        </button>
      ))}
    </nav>
  );
}

/** Room under the buttons for what floats above the action bar: the rest countdown, or the offer to turn it on. */
const REST_ROOM = 60;
const REST_OFFER_ROOM = 160;

/**
 * Under the exercise, within the thumb's reach: the one before and the one after it, by name (ADR 109). Each keeps its
 * half, so "Następne" never moves; it stands out once the exercise on the screen is done.
 */
export function WorkoutExerciseSteps({ onSelect, ...rest }: WorkoutExerciseTabsProps) {
  const resting = useRestTimer();
  const offered = useRestOffer();
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  if (at < 0 || tabs.length < 2) return null;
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
            {tab.part === 1 && <TabMark number={tab.number} state="done" done />}
          </span>
          {tab.names.map((name, i) => (
            <span key={i} className="text-[14px] leading-tight font-bold line-clamp-2">{name}</span>
          ))}
        </span>
      </button>
    );
  };
  return (
    <div className="mt-3 grid grid-cols-2 gap-2" style={{ marginBottom: resting ? REST_ROOM : offered ? REST_OFFER_ROOM : 0 }}>
      {step(false)}
      {step(true)}
    </div>
  );
}
