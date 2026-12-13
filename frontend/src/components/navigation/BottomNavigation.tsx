import { memo, useCallback, useEffect, useState, type ReactElement } from "react";
import type { TabType } from "@/types";

interface BottomNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onAddWorkout: () => void;
  isWorkoutDetail?: boolean;
  hasActiveWorkout?: boolean;
  workoutStartedAt?: string | null;
}

const navTabs: { id: TabType; label: string; icon: (active: boolean) => ReactElement }[] = [
  {
    id: "trainings",
    label: "Treningi",
    icon: (active) => (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
    ),
  },
  {
    id: "exercises",
    label: "Ćwiczenia",
    icon: (active) => (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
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
    label: "Plany",
    icon: (active) => (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
        <rect x="9" y="3" width="6" height="4" rx="1"/>
        <line x1="9" y1="12" x2="15" y2="12"/>
        <line x1="9" y1="16" x2="13" y2="16"/>
      </svg>
    ),
  },
  {
    id: "stats",
    label: "Statystyki",
    icon: (active) => (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="13" width="4" height="7" rx="1"/>
        <rect x="10" y="8" width="4" height="12" rx="1"/>
        <rect x="17" y="4" width="4" height="16" rx="1"/>
      </svg>
    ),
  },
];

const labelClass = "text-label leading-[14px] font-medium whitespace-nowrap";
/** The centre action is taller than the bar and sticks out above it (#265); its caption stays in line with the others. */
const centerButtonClass =
  "flex flex-col items-center justify-end gap-0.5 shrink-0 w-14 h-[72px] -mt-7 pb-1 px-0 bg-transparent border-none cursor-pointer transition-transform active:scale-95";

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
        className="flex items-center justify-center h-11 px-3 mb-1 rounded-full font-mono font-bold text-[17px] num-tabular"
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

  const renderTab = (tab: (typeof navTabs)[number]) => {
    const isActive = !isWorkoutDetail && activeTab === tab.id;
    return (
      <button
        key={tab.id}
        onClick={() => handleTabChange(tab.id)}
        className="flex flex-col items-center justify-center gap-0.5 shrink-0 min-w-11 h-11 px-0 bg-transparent border-none cursor-pointer transition-transform active:scale-95"
        style={{ color: isActive ? "var(--gg-a2)" : "var(--gg-text-muted)" }}
        aria-current={isActive ? "page" : undefined}
      >
        {tab.icon(isActive)}
        <span className={labelClass}>{tab.label}</span>
      </button>
    );
  };

  return (
    <nav
      className="absolute bottom-0 left-0 right-0 z-30 flex items-center justify-center pointer-events-none"
      style={{
        paddingBottom: "max(1rem, env(safe-area-inset-bottom, 1rem))",
        paddingLeft: "1rem",
        paddingRight: "1rem",
        paddingTop: "0.5rem",
      }}
      role="navigation"
      aria-label="Nawigacja główna"
    >
      <div
        className="flex items-center w-full max-w-md pointer-events-auto rounded-full px-2 py-[5px]"
        style={{
          background: "var(--gg-nav-bg)",
          border: "1px solid var(--gg-border-med)",
          boxShadow: "var(--gg-shadow-elevated)",
          backdropFilter: "blur(20px)",
        }}
      >
        {/* Two tabs, the centre action, two tabs (#248). Equal sides keep the action in the middle. */}
        <div className="flex flex-1 basis-0 justify-around">{navTabs.slice(0, 2).map(renderTab)}</div>

        {hasActiveWorkout && workoutStartedAt ? (
          <WorkoutTimerPill onClick={onAddWorkout} workoutStartedAt={workoutStartedAt} />
        ) : (
          <button onClick={onAddWorkout} className={centerButtonClass} aria-label="Trenuj: nowy trening">
            <span
              className="flex items-center justify-center w-[52px] h-[52px] shrink-0 rounded-full text-white"
              style={{ background: "var(--gg-btn-bg)", boxShadow: "0 2px 10px rgba(0,0,0,0.3)" }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </span>
            <span className={labelClass} style={{ color: "var(--gg-text)" }}>Trenuj</span>
          </button>
        )}

        <div className="flex flex-1 basis-0 justify-around">{navTabs.slice(2).map(renderTab)}</div>
      </div>
    </nav>
  );
});
