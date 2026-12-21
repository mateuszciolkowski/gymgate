import { cloneElement, memo, useCallback, useEffect, useState, type ReactElement, type SVGProps } from "react";
import type { TabType } from "@/types";
import { ThemedIcon, type IconId } from "@/components/icons/ThemedIcon";
import { FORWARD_WHEEL_ATTR } from "@/components/layouts/bottomBar";
import type { IconSet } from "@/hooks/useTheme";

interface BottomNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onAddWorkout: () => void;
  isWorkoutDetail?: boolean;
  hasActiveWorkout?: boolean;
  workoutStartedAt?: string | null;
}

/**
 * Start, Treningi | Trenuj | Ćwiczenia, Plany (ADR 056); Statystyki are the second view of Treningi (ADR 057).
 * Tab icons; the theme may restyle their stroke (.gg-icon), swap them for its icon set (ThemedIcon) and restyle the
 * active marker (--gg-nav-indicator, index.css).
 */
const navTabs: { id: TabType; iconId: IconId; label: string; icon: (active: boolean) => ReactElement }[] = [
  {
    id: "home",
    iconId: "home",
    label: "Start",
    icon: (active) => (
      <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
    ),
  },
  {
    id: "trainings",
    iconId: "stats",
    label: "Historia",
    icon: (active) => (
      <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="13" width="4" height="7" rx="1"/>
        <rect x="10" y="8" width="4" height="12" rx="1"/>
        <rect x="17" y="4" width="4" height="16" rx="1"/>
      </svg>
    ),
  },
  {
    id: "exercises",
    iconId: "workouts",
    label: "Ćwiczenia",
    icon: (active) => (
      <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <line x1="8.5" y1="12" x2="15.5" y2="12"/>
        <line x1="5" y1="8.5" x2="5" y2="15.5"/>
        <line x1="7.5" y1="7" x2="7.5" y2="17"/>
        <line x1="16.5" y1="7" x2="16.5" y2="17"/>
        <line x1="19" y1="8.5" x2="19" y2="15.5"/>
      </svg>
    ),
  },
  {
    id: "plans",
    iconId: "plans",
    label: "Plany",
    icon: (active) => (
      <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
        <rect x="9" y="3" width="6" height="4" rx="1"/>
        <line x1="9" y1="12" x2="15" y2="12"/>
        <line x1="9" y1="16" x2="13" y2="16"/>
      </svg>
    ),
  },
];

/** A tab's icon in the current theme's set, or in `set` (theme previews). */
export function NavTabIcon({ index, active = false, size = 20, set }: { index: number; active?: boolean; size?: number; set?: IconSet }) {
  const tab = navTabs[index];
  return (
    <ThemedIcon id={tab.iconId} size={size} set={set}>
      {cloneElement(tab.icon(active) as ReactElement<SVGProps<SVGSVGElement>>, { width: size, height: size })}
    </ThemedIcon>
  );
}

const labelClass = "text-label leading-[14px] font-medium whitespace-nowrap";
/** A quarter of the centre action sticks out above the bar (#265); its caption stays in line with the others. */
const centerButtonClass =
  "flex flex-col items-center justify-end shrink-0 w-14 h-[60px] -mt-4 pb-1 px-0 bg-transparent border-none cursor-pointer transition-transform active:scale-95";

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function WorkoutTimerPill({
  onClick,
  workoutStartedAt,
}: {
  onClick: () => void;
  workoutStartedAt: string;
}) {
  const [elapsed, setElapsed] = useState(() =>
    Math.max(0, Math.floor((Date.now() - new Date(workoutStartedAt).getTime()) / 1000)),
  );

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Math.max(0, Math.floor((Date.now() - new Date(workoutStartedAt).getTime()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [workoutStartedAt]);

  return (
    <button
      onClick={onClick}
      className={centerButtonClass}
      aria-label="Wróć: kontynuuj trening"
    >
      <span
        className="flex items-center justify-center h-10 px-3 mb-0.5 rounded-full font-bold text-[16px] num-tabular"
        style={{
          color: "var(--gg-a2)",
          background: "var(--gg-surface2)",
          border: "1.5px solid var(--gg-a1)",
          boxShadow: "0 2px 10px rgba(0,0,0,0.3)",
        }}
      >
        {formatElapsed(elapsed)}
      </span>
      <span className={labelClass} style={{ color: "var(--gg-a2)" }}>Wróć</span>
    </button>
  );
}

export const BottomNavigation = memo(function BottomNavigation({
  activeTab,
  onTabChange,
  onAddWorkout,
  isWorkoutDetail = false,
  hasActiveWorkout = false,
  workoutStartedAt,
}: BottomNavigationProps) {
  const handleTabChange = useCallback(
    (tab: TabType) => onTabChange(tab),
    [onTabChange],
  );

  // `data-pos` is the slot in the bar (the centre action is 3), for the plate colours of the Talerze theme.
  const renderTab = (tab: (typeof navTabs)[number], i: number) => {
    // Statystyki are a view of Treningi (ADR 057).
    const isActive = !isWorkoutDetail && (activeTab === tab.id || (tab.id === "trainings" && activeTab === "stats"));
    return (
      <button
        key={tab.id}
        onClick={() => handleTabChange(tab.id)}
        className="gg-nav-tab relative flex flex-col items-center justify-center gap-0.5 shrink-0 min-w-11 h-11 px-0 bg-transparent border-none cursor-pointer transition-transform active:scale-95"
        data-pos={i < 2 ? i + 1 : i + 2}
        aria-current={isActive ? "page" : undefined}
      >
        <span className="gg-nav-icon relative flex"><NavTabIcon index={i} active={isActive} /></span>
        <span className={labelClass}>{tab.label}</span>
      </button>
    );
  };

  return (
    <nav
      {...{ [FORWARD_WHEEL_ATTR]: "" }}
      className="gg-nav absolute bottom-0 left-0 right-0 z-30 flex items-center justify-center pointer-events-none"
      role="navigation"
      aria-label="Nawigacja główna"
    >
      <div
        className="gg-nav-shell flex items-center w-full max-w-md pointer-events-auto px-2 py-[5px]"
      >
        {/* Two tabs, the centre action, two tabs (#248). Equal sides keep the action in the middle. */}
        <div className="flex flex-1 basis-0 justify-around">{navTabs.slice(0, 2).map(renderTab)}</div>

        {hasActiveWorkout && workoutStartedAt ? (
          <WorkoutTimerPill onClick={onAddWorkout} workoutStartedAt={workoutStartedAt} />
        ) : (
          <button onClick={onAddWorkout} className={centerButtonClass} aria-label="Trenuj: nowy trening">
            <span
              className="flex items-center justify-center w-11 h-11 shrink-0 rounded-full text-[var(--gg-on-accent)]"
              style={{ background: "var(--gg-btn-bg)", boxShadow: "0 2px 10px rgba(0,0,0,0.3)" }}
            >
              <ThemedIcon id="plus" size={24}>
                <svg className="gg-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="12" y1="5" x2="12" y2="19"/>
                  <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
              </ThemedIcon>
            </span>
            <span className={labelClass} style={{ color: "var(--gg-text)" }}>Trenuj</span>
          </button>
        )}

        <div className="flex flex-1 basis-0 justify-around">{navTabs.slice(2).map((t, i) => renderTab(t, i + 2))}</div>
      </div>
    </nav>
  );
});
