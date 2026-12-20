import { useState } from "react";
import { FilterChip, TextField } from "@/components/ui";
import {
  activeFilterCount,
  EMPTY_HISTORY_FILTER,
  HISTORY_PERIODS,
  OPTIONS_SHOWN,
  visibleOptions,
  type HistoryFilter,
  type HistoryOption,
} from "@/utils/historyFilter";

interface Options {
  plans: HistoryOption[];
  exercises: HistoryOption[];
  gyms: HistoryOption[];
}

/** One group of the "Filtry" panel: tap a chip to pick it, tap it again to clear; a long list gets its own search. */
function Group({ title, items, value, onPick }: { title: string; items: HistoryOption[]; value: string | null; onPick: (id: string | null) => void }) {
  const [query, setQuery] = useState("");
  if (items.length === 0) return null;
  const shown = visibleOptions(items, query, value);
  return (
    <div>
      <div className="text-label font-bold mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
        {title}
      </div>
      {items.length > OPTIONS_SHOWN && (
        <TextField
          type="search"
          aria-label={`Szukaj: ${title.toLowerCase()}`}
          placeholder={`Szukaj (${items.length})`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mb-1.5"
        />
      )}
      <div className="flex flex-wrap gap-1.5">
        {shown.length === 0 && (
          <span className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
            Nic nie pasuje
          </span>
        )}
        {shown.map((o) => (
          <FilterChip key={o.id} label={o.name} isActive={value === o.id} onClick={() => onPick(value === o.id ? null : o.id)} />
        ))}
      </div>
    </div>
  );
}

/**
 * Filters above the completed workouts on Historia → Treningi (ADR 063): one "Filtruj" button (with the count of set
 * filters) opens a panel with search, period, plan, exercise and gym. Same as the app's HistoryFilters.
 */
export function HistoryFilters({ filter, onChange, options }: { filter: HistoryFilter; onChange: (f: HistoryFilter) => void; options: Options }) {
  const [open, setOpen] = useState(false);
  const active = activeFilterCount(filter);
  const set = (patch: Partial<HistoryFilter>) => onChange({ ...filter, ...patch });

  const count = active + (filter.period !== "all" ? 1 : 0);
  return (
    <div className="flex flex-col gap-2.5 mb-3" data-testid="history-filters">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="gg-chip min-h-9 px-3.5 rounded-full border-none cursor-pointer text-[13px] font-semibold whitespace-nowrap"
          style={{ background: count > 0 ? "var(--gg-btn-bg)" : "var(--gg-surface2)", color: count > 0 ? "var(--gg-on-accent)" : "var(--gg-text-sub)" }}
        >
          Filtruj{count > 0 ? ` · ${count}` : ""}
        </button>
        {count > 0 && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_HISTORY_FILTER)}
            className="text-[13px] font-semibold bg-transparent border-none cursor-pointer p-0"
            style={{ color: "var(--gg-a1)" }}
          >
            Wyczyść
          </button>
        )}
      </div>
      {open && (
        <div className="gg-card gg-look-card p-3.5 flex flex-col gap-3" data-testid="history-filter-panel">
          <TextField
            type="search"
            aria-label="Szukaj treningu"
            placeholder="Szukaj treningu"
            value={filter.query}
            onChange={(e) => set({ query: e.target.value })}
          />
          <div>
            <div className="text-label font-bold mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
              Okres
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Okres">
              {HISTORY_PERIODS.map((p) => (
                <FilterChip key={p.id} label={p.label} isActive={filter.period === p.id} onClick={() => set({ period: p.id })} />
              ))}
            </div>
          </div>
          <Group title="Plan" items={options.plans} value={filter.planId} onPick={(planId) => set({ planId })} />
          <Group title="Ćwiczenie" items={options.exercises} value={filter.exerciseId} onPick={(exerciseId) => set({ exerciseId })} />
          {options.gyms.length > 1 && <Group title="Siłownia" items={options.gyms} value={filter.gym} onPick={(gym) => set({ gym })} />}
        </div>
      )}
    </div>
  );
}
