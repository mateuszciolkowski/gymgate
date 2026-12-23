import { useState, type ReactNode } from "react";
import { Button, Modal, SearchField } from "@/components/ui";
import { RowChevron } from "@/components/icons";
import {
  EMPTY_HISTORY_FILTER,
  filterChips,
  HISTORY_PERIODS,
  resultsLabel,
  searchOptions,
  type HistoryFilter,
  type historyOptions,
} from "@/utils/historyFilter";

type Options = ReturnType<typeof historyOptions>;
type ListKey = "exerciseId" | "planId" | "gym";

/** From this many options a list gets its own search field. */
const SEARCH_FROM = 8;

interface HistoryFiltersProps {
  filter: HistoryFilter;
  onChange: (filter: HistoryFilter) => void;
  options: Options;
  /** How many workouts pass the filter now. */
  found: number;
  /** Left side of the row: the first month of the list. */
  title: ReactNode;
  /** Beside the filter button (sorting). */
  children?: ReactNode;
}

/**
 * Filters of the completed workouts on Historia → Treningi (ADR 063, 078): the filter button opens one window with search, period
 * and a row per list (exercise, plan, gym); set filters are chips above the workouts, a tap removes one. Every choice
 * works at once. Same as the app's HistoryFilters.
 */
export function HistoryFilters({ filter, onChange, options, found, title, children }: HistoryFiltersProps) {
  const [open, setOpen] = useState(false);
  const chips = filterChips(filter, options);
  const clear = () => onChange(EMPTY_HISTORY_FILTER);

  return (
    <div className="mb-2 flex flex-col gap-2" data-testid="history-filters">
      <div className="flex items-center gap-1">
        <div className="flex-1 min-w-0">{title}</div>
        {children}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={chips.length > 0 ? `Filtruj, ustawione: ${chips.length}` : "Filtruj"}
          onClick={() => setOpen(true)}
          className="relative shrink-0 w-11 h-11 -mr-2.5 flex items-center justify-center rounded-xl bg-transparent border-none cursor-pointer"
          style={{ color: chips.length > 0 ? "var(--gg-a2)" : "var(--gg-text-sub)" }}
        >
          <svg className="gg-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          {chips.length > 0 && (
            <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[12px] leading-[18px] font-bold text-center num-tabular" style={{ background: "var(--gg-a1)", color: "var(--gg-on-accent)" }}>
              {chips.length}
            </span>
          )}
        </button>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ustawione filtry">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-label={`Usuń filtr: ${c.label}`}
              onClick={() => onChange({ ...filter, [c.key]: EMPTY_HISTORY_FILTER[c.key] })}
              className="gg-chip hit-44 max-w-full pl-3 pr-2.5 rounded-lg text-[13px] font-semibold cursor-pointer flex items-center gap-1.5"
              style={{ minHeight: 36, background: "var(--gg-surface)", color: "var(--gg-a2)", border: "1px solid var(--gg-a1)" }}
            >
              <span className="truncate">{c.label}</span>
              <svg className="gg-icon shrink-0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          ))}
          {chips.length > 1 && (
            <button type="button" onClick={clear} className="hit-44 px-2 text-[13px] font-semibold bg-transparent border-none cursor-pointer" style={{ minHeight: 36, color: "var(--gg-text-sub)" }}>
              Wyczyść
            </button>
          )}
        </div>
      )}
      <FilterModal isOpen={open} onClose={() => setOpen(false)} filter={filter} onChange={onChange} options={options} found={found} canClear={chips.length > 0} onClear={clear} />
    </div>
  );
}

function FilterModal({ isOpen, onClose, filter, onChange, options, found, canClear, onClear }: {
  isOpen: boolean;
  onClose: () => void;
  filter: HistoryFilter;
  onChange: (filter: HistoryFilter) => void;
  options: Options;
  found: number;
  canClear: boolean;
  onClear: () => void;
}) {
  const [list, setList] = useState<ListKey | null>(null);
  const [query, setQuery] = useState("");
  const lists = [
    { key: "exerciseId" as const, title: "Ćwiczenie", any: "Dowolne", items: options.exercises },
    { key: "planId" as const, title: "Plan", any: "Dowolny", items: options.plans },
    { key: "gym" as const, title: "Siłownia", any: "Dowolna", items: options.gyms.length > 1 ? options.gyms : [] },
  ].filter((l) => l.items.length > 0);
  const shown = lists.find((l) => l.key === list);
  const show = (key: ListKey | null) => {
    setQuery("");
    setList(key);
  };
  const close = () => {
    show(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title={shown?.title ?? "Filtruj treningi"} onBack={shown && (() => show(null))}>
      {shown ? (
        <div className="flex flex-col gap-2 max-h-[calc(100dvh-9rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))]" data-testid="history-filter-list">
          {shown.items.length >= SEARCH_FROM && <SearchField value={query} onChange={setQuery} placeholder="Szukaj" label={`Szukaj: ${shown.title.toLowerCase()}`} />}
          <div className="overflow-y-auto min-h-0 -mx-2 px-2">
            {[...(query.trim() ? [] : [{ id: null, name: shown.any }]), ...searchOptions(shown.items, query)].map((o, i) => {
              const on = filter[shown.key] === o.id;
              return (
                <button
                  key={o.id ?? ""}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    onChange({ ...filter, [shown.key]: o.id });
                    show(null);
                  }}
                  className="gg-row w-full py-2 px-1 flex items-center justify-between gap-3 text-left text-[15px] font-semibold bg-transparent border-none cursor-pointer"
                  style={{ minHeight: 52, color: on ? "var(--gg-a2)" : "var(--gg-text)", borderTop: i > 0 ? "1px solid var(--gg-border)" : undefined }}
                >
                  <span className="min-w-0">{o.name}</span>
                  {on && (
                    <svg className="gg-icon shrink-0" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12l5 5 9-9" />
                    </svg>
                  )}
                </button>
              );
            })}
            {query.trim() && searchOptions(shown.items, query).length === 0 && (
              <p className="m-0 py-6 text-center text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Nic nie pasuje</p>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5 max-h-[calc(100dvh-9rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))]" data-testid="history-filter-panel">
          <div className="overflow-y-auto min-h-0 flex flex-col gap-5 -m-1 p-1">
            <SearchField value={filter.query} onChange={(q) => onChange({ ...filter, query: q })} placeholder="Szukaj treningu" />
            <div>
              <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>Okres</h4>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Okres">
                {HISTORY_PERIODS.map((p) => {
                  const on = filter.period === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onChange({ ...filter, period: p.id })}
                      className="gg-chip min-h-11 px-2 rounded-xl text-[14px] font-semibold cursor-pointer"
                      style={{
                        background: "var(--gg-surface2)",
                        color: on ? "var(--gg-a2)" : "var(--gg-text-sub)",
                        border: `1px solid ${on ? "var(--gg-a1)" : "var(--gg-border)"}`,
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {lists.length > 0 && (
              <div className="gg-look-radius-md overflow-hidden shrink-0" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}>
                {lists.map((l, i) => {
                  const value = filter[l.key];
                  return (
                    <button
                      key={l.key}
                      type="button"
                      onClick={() => show(l.key)}
                      className="gg-row w-full pl-4 pr-3 flex items-center gap-2.5 text-left bg-transparent border-none cursor-pointer"
                      style={{ minHeight: 56, borderTop: i > 0 ? "1px solid var(--gg-border)" : undefined }}
                    >
                      <span className="text-[15px] font-semibold" style={{ color: "var(--gg-text)" }}>{l.title}</span>
                      <span className="flex-1 min-w-0 truncate text-right text-[14px] font-semibold" style={{ color: value === null ? "var(--gg-text-muted)" : "var(--gg-a2)" }}>
                        {value === null ? l.any : (l.items.find((o) => o.id === value)?.name ?? l.title)}
                      </span>
                      <RowChevron />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex gap-2.5 shrink-0">
            <Button variant="secondary" size="lg" style={{ paddingInline: 16 }} onClick={onClear} disabled={!canClear}>Wyczyść</Button>
            <Button size="lg" fullWidth className="min-w-0" style={{ paddingInline: 10 }} onClick={close} disabled={found === 0}>{resultsLabel(found)}</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
