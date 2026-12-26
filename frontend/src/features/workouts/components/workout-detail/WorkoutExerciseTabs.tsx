import { useEffect, useRef } from "react";
import { clientKey, type WorkoutItem } from "@/types";
import { progressParts, type PlannedItem } from "@/utils/nextExercise";
import { supersetDisplayOrder, supersetLabels } from "@/utils/superset";

interface WorkoutExerciseTabsProps {
  /** The visible exercises, sorted by `orderInWorkout`. */
  items: WorkoutItem[];
  /** The same exercises with their planned sets. */
  planned: PlannedItem[];
  current: string | null;
  onSelect: (key: string) => void;
}

/** The exercises of a workout in progress as tabs (ADR 109): one is on the screen, a superset pair shares a tab. */
export function WorkoutExerciseTabs({ items, planned, current, onSelect }: WorkoutExerciseTabsProps) {
  const row = useRef<HTMLElement>(null);
  const labels = supersetLabels(items);
  const parts = progressParts(planned);
  const order = supersetDisplayOrder(items);
  const tabs = order.flatMap((index, position) => {
    const label = labels[index];
    if (label?.endsWith("2")) return []; // in the tab of its pair
    const pair = label ? [index, order[position + 1]!] : [index];
    const keys = pair.map((i) => clientKey(items[i]!));
    const part = pair.reduce((sum, _, i) => sum + parts[position + i]!, 0) / pair.length;
    // A pair opens at its first exercise with sets left.
    const target = keys[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? keys[0]!;
    return [{ key: keys[0]!, target, number: label?.[0] ?? String(position + 1), names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: keys.includes(current ?? "") }];
  });
  const currentTab = tabs.find((t) => t.isCurrent)?.key;
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (el) row.current!.scrollTo?.({ left: el.offsetLeft - (row.current!.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [currentTab, tabs.length]);
  return (
    <nav ref={row} aria-label="Ćwiczenia w treningu" className="scrollbar-hide relative -mx-4 sm:-mx-5 px-4 sm:px-5 mb-3 flex sm:flex-wrap gap-2 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          data-testid="workout-tab"
          aria-current={t.isCurrent || undefined}
          onClick={() => !t.isCurrent && onSelect(t.target)}
          className="gg-exercise-tab"
        >
          <span className="flex items-center gap-1.5 text-[12px] font-bold num-tabular">
            {t.number}
            {t.part === 1 && (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Zrobione" style={{ color: "var(--gg-a2)" }}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </span>
          {t.names.map((name, i) => (
            <span key={i} className={`w-full text-[13px] leading-tight font-semibold ${t.names.length > 1 ? "truncate" : "line-clamp-2"}`}>{name}</span>
          ))}
          <span aria-hidden="true" className="mt-auto w-full h-1 shrink-0 rounded-full overflow-hidden" style={{ background: "var(--gg-surface3)" }}>
            <span data-testid="workout-progress-part" className="block h-full rounded-full transition-all" style={{ width: `${t.part * 100}%`, background: "var(--gg-a1)" }} />
          </span>
        </button>
      ))}
    </nav>
  );
}
