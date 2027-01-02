import { useEffect, useId, useRef, useState } from "react";
import { gymLabel } from "@/utils/gymResults";

/**
 * Gym filter of the exercise screen (ADR 044, compact since #381): one small button with the current choice ("Wszystkie"
 * or the gym name, truncated) and a chevron, under the section tabs on a phone and in their row on a wider screen; since #400 it is a narrow
 * `gg-tabs` strip of its own, so every theme gives it the tab bar's height and look; it opens a list underneath
 * ("Wszystkie siłownie" plus one option per gym). `selected` null = all. Picking an option closes the list.
 */
export function GymDropdown({
  gyms,
  names,
  selected,
  onSelect,
  testId = "gym-filter",
  wide = false,
}: {
  gyms: string[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (gym: string | null) => void;
  testId?: string;
  /** In a row of its own on every screen (on a phone it always is): room for the whole name. */
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const options: { key: string | null; label: string }[] = [
    { key: null, label: "Wszystkie siłownie" },
    ...gyms.map((g) => ({ key: g, label: gymLabel(g, names) })),
  ];
  const current = options.find((o) => o.key === selected) ?? options[0];

  return (
    <div
      ref={root}
      className={`gg-tabs relative shrink-0 ${wide ? "max-w-full" : "max-w-full sm:max-w-[96px]"}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Siłownia: ${current.label}`}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
        className="gg-tab flex items-center gap-1 w-full min-h-9 pl-2 pr-1.5 text-label font-bold cursor-pointer transition-all"
      >
        <span className="truncate">{current.key === null ? "Wszystkie" : current.label}</span>
        <svg aria-hidden="true" data-testid={`${testId}-chevron`} className="shrink-0 w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined }}>
          <path d="M2.5 4.5 6 8l3.5-3.5" />
        </svg>
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Siłownia"
          data-testid={`${testId}-list`}
          className="absolute right-0 top-full mt-1 z-20 min-w-full w-max max-w-[80vw] max-h-64 overflow-auto rounded-lg p-1 m-0 list-none"
          style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}
        >
          {options.map((o) => {
            const on = o.key === current.key;
            return (
              <li
                key={o.key ?? "all"}
                role="option"
                aria-selected={on}
                tabIndex={0}
                data-testid={`${testId}-${o.key ?? "all"}`}
                onClick={() => {
                  onSelect(o.key);
                  setOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(o.key);
                    setOpen(false);
                  }
                }}
                className="hit-44 flex items-center py-2 px-3 rounded-md text-[13px] font-bold cursor-pointer"
                style={{ color: on ? "var(--gg-a2)" : "var(--gg-text-sub)", background: on ? "var(--gg-surface2)" : "transparent" }}
              >
                {o.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
