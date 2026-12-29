import type { ReactElement } from "react";
import { FORWARD_WHEEL_ATTR } from "@/components/layouts/bottomBar";
import { NavTabIcon } from "./BottomNavigation";
import { SIDE_BAR, SIDE_ROW } from "./sideStyles";

export type AdminTab = "people" | "exercises" | "plans" | "gyms" | "log";

/** `appTab` = the icon of the app's own tab, which the theme may swap. */
const TABS: { id: AdminTab; label: string; paths?: ReactElement; appTab?: number }[] = [
  { id: "people", label: "Osoby", paths: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.5c2.1.8 3.5 2.8 3.5 5.5" /></> },
  { id: "exercises", label: "Ćwiczenia", appTab: 2 },
  { id: "plans", label: "Plany", appTab: 3 },
  { id: "gyms", label: "Siłownie", paths: <><path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></> },
  { id: "log", label: "Dziennik", paths: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></> },
];
/** Plate colours of the Talerze theme; it has four, the app's centre action being the third slot. */
const PLATES = [1, 2, 4, 5, 1];

interface Props {
  active: AdminTab;
  onChange: (tab: AdminTab) => void;
  /** Computer: beside the content, in place of the side menu. */
  side?: boolean;
}

/** The menu of "Narzędzia administratora" (ADR 132): it stands where the app's own menu does, so nothing leads out by accident. */
export function AdminNavigation({ active, onChange, side = false }: Props) {
  const tabs = TABS.map(({ id, label, paths, appTab }, i) => {
    const on = id === active;
    return (
      <button
        key={id}
        type="button"
        data-pos={PLATES[i]}
        aria-current={on ? "page" : undefined}
        onClick={() => onChange(id)}
        className={side
          ? SIDE_ROW
          : "gg-nav-tab relative flex flex-1 basis-0 flex-col items-center justify-center gap-0.5 min-w-11 h-11 px-0 bg-transparent border-none cursor-pointer transition-transform active:scale-95"}
        style={side ? { background: on ? "var(--gg-surface2)" : "transparent", color: on ? "var(--gg-text)" : "var(--gg-text-sub)" } : undefined}
      >
        <span className={side ? "flex shrink-0" : "gg-nav-icon relative flex"} style={side ? { color: on ? "var(--gg-a2)" : "var(--gg-text-muted)" } : undefined}>
          {appTab !== undefined ? <NavTabIcon index={appTab} active={on} /> : (
            <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
          )}
        </span>
        <span className={side ? undefined : "text-label leading-[14px] font-medium whitespace-nowrap"}>{label}</span>
      </button>
    );
  });
  if (side) {
    return (
      <aside className={SIDE_BAR} style={{ background: "var(--gg-bg)", borderRight: "1px solid var(--gg-border)" }}>
        <nav aria-label="Menu administratora" className="flex flex-col gap-0.5">{tabs}</nav>
      </aside>
    );
  }
  return (
    <nav {...{ [FORWARD_WHEEL_ATTR]: "" }} aria-label="Menu administratora" className="gg-nav absolute bottom-0 left-0 right-0 z-30 flex items-center justify-center pointer-events-none">
      <div className="gg-nav-shell flex items-center w-full max-w-md pointer-events-auto px-2 py-[5px]">{tabs}</div>
    </nav>
  );
}
