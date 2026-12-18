import { gymLabel } from "@/utils/gymResults";

/**
 * "Wszystkie" plus one chip per gym (#304, #335). `selected` null = all. Same chips in the exercise screen and in
 * "Ciężary na siłowniach"; `all` hides "Wszystkie" where a gym must be picked.
 */
export function GymChips({
  gyms,
  names,
  selected,
  onSelect,
  all = true,
  testId = "gym-filter",
}: {
  gyms: string[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (gym: string | null) => void;
  all?: boolean;
  testId?: string;
}) {
  const chip = (key: string | null, label: string) => {
    const on = selected === key;
    return (
      <button
        key={key ?? "all"}
        type="button"
        aria-pressed={on}
        data-testid={`${testId}-${key ?? "all"}`}
        onClick={() => onSelect(key)}
        className="gg-chip hit-44 py-1.5 px-3.5 rounded-lg text-[13px] font-bold cursor-pointer transition-colors"
        style={{
          background: on ? "var(--gg-surface)" : "var(--gg-surface2)",
          color: on ? "var(--gg-a2)" : "var(--gg-text-sub)",
          border: on ? "1px solid var(--gg-a1)" : "1px solid var(--gg-border)",
        }}
      >
        {label}
      </button>
    );
  };
  return (
    <div role="group" aria-label="Siłownia" data-testid={testId} className="flex gap-2 flex-wrap">
      {all && chip(null, "Wszystkie")}
      {gyms.map((g) => chip(g, gymLabel(g, names)))}
    </div>
  );
}
