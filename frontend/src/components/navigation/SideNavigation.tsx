import { stepOfTab, type TourTopic } from "@/utils/tour";
import { memo, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { BrandMark } from "@/components/icons/BrandMark";
import { useLogout } from "@/hooks/useLogout";
import { FeedbackModal } from "@/features/feedback";
import { coachApi, useIsCoach } from "@/features/coach/coachApi";
import type { TabType, Workout } from "@/types";
import { computeWorkoutElapsed } from "@/utils/workoutTimer";
import { menuItems, tutorialIcon } from "./menuItems";
import { TutorialModal } from "./TutorialModal";

interface SideNavigationProps {
  activeTab: TabType;
  onNavigate: (tab: TabType) => void;
  /** Starts a workout, or opens the one in progress. */
  onTrain: () => void;
  activeWorkout?: Workout | null;
  /** The sync chip, which has no strip of its own here; shown only when changes wait or there is no internet. */
  status?: ReactNode;
  synced?: boolean;
  /** Starts a tutorial of "Samouczek" (ADR 116). */
  onRunTour: (topic: TourTopic) => void;
}

/** Short names: they also stand under the icons on a narrower screen. */
const SHORT: Partial<Record<TabType, string>> = { plans: "Plany", trainings: "Historia" };

/** Plans and history are what a computer is used for (PRODUCT.md), so they stand right under Start. */
const ORDER: TabType[] = ["home", "plans", "trainings", "stats", "exercises", "clients", "menu"];

function elapsedText(workout: Workout, now: number): string {
  const { elapsed } = computeWorkoutElapsed(workout, now);
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
}

function TrainButton({ workout, onClick }: { workout?: Workout | null; onClick: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const running = !!workout;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return (
    <Button variant="secondary" fullWidth data-tour="train" onClick={onClick} style={{ paddingInline: 6 }}>
      {workout ? <span className="num-tabular leading-tight">Wróć<span className="max-[1399px]:sr-only"> do treningu</span> <span className="max-[1399px]:block">{elapsedText(workout, now)}</span></span> : "Trenuj"}
    </Button>
  );
}

/** The menu of the computer layout (ADR 095): always visible, in place of the drawer and the tab bar. */
export const SideNavigation = memo(function SideNavigation({ activeTab, onNavigate, onTrain, activeWorkout, status, synced = true, onRunTour }: SideNavigationProps) {
  const { user } = useAuth();
  const isCoach = useIsCoach();
  useEffect(() => {
    if (navigator.onLine) coachApi.me().catch(() => undefined);
  }, []);
  const { logout, dialog } = useLogout();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const items = [...menuItems(isCoach)].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const row = "gg-side-item w-full min-h-11 py-1.5 min-[1400px]:py-0 px-1 min-[1400px]:px-3 flex flex-col min-[1400px]:flex-row justify-center min-[1400px]:justify-start items-center gap-1 min-[1400px]:gap-3 rounded-xl border-none cursor-pointer text-center min-[1400px]:text-left text-[12.5px] min-[1400px]:text-[15px] font-semibold transition-colors";

  return (
    <aside className="w-[92px] min-[1400px]:w-[232px] shrink-0 h-[100dvh] flex flex-col px-2 min-[1400px]:px-3.5 pt-6 pb-4 overflow-y-auto scrollbar-hide" style={{ background: "var(--gg-bg)", borderRight: "1px solid var(--gg-border)" }}>
      <div className="px-1 min-[1400px]:px-3 pb-5 flex flex-col min-[1400px]:flex-row items-center gap-1 min-[1400px]:gap-2.5 font-barlow font-extrabold text-[16px] min-[1400px]:text-[20px] leading-tight" style={{ color: "var(--gg-text)" }}>
        <BrandMark size={28} />
        GymGate
      </div>
      <TrainButton workout={activeWorkout} onClick={onTrain} />
      <nav aria-label="Nawigacja główna" className="mt-4 flex flex-col gap-0.5">
        {items.map((item) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              data-tour={item.id === "stats" ? "stats" : stepOfTab(item.id)}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
              className={row}
              style={{ background: active ? "var(--gg-surface2)" : "transparent", color: active ? "var(--gg-text)" : "var(--gg-text-sub)" }}
            >
              <span className="flex shrink-0" style={{ color: active ? "var(--gg-a2)" : "var(--gg-text-muted)" }}>{item.icon}</span>
              {SHORT[item.id] ?? item.label}
            </button>
          );
        })}
      </nav>
      <div className="flex-1 min-h-6" />
      <button type="button" onClick={() => setTutorialOpen(true)} className={row} style={{ background: "transparent", color: "var(--gg-text-muted)" }}>
        <span className="flex shrink-0">{tutorialIcon}</span>
        Samouczek
      </button>
      <button type="button" onClick={() => setFeedbackOpen(true)} className={row} style={{ background: "transparent", color: "var(--gg-text-muted)" }}>
        <span className="flex shrink-0">
          <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
          </svg>
        </span>
        Zgłoś uwagę
      </button>
      {!synced && status}
      <div className="mt-3 pt-3 flex items-center justify-center gap-1" style={{ borderTop: "1px solid var(--gg-border)" }}>
        <div className="flex-1 min-w-0 px-2 max-[1399px]:hidden">
          <p className="m-0 text-[14px] font-semibold truncate" style={{ color: "var(--gg-text)" }}>{user ? `${user.firstName} ${user.lastName}` : ""}</p>
          <p className="m-0 text-[12px] truncate" style={{ color: "var(--gg-text-muted)" }}>{user?.email}</p>
        </div>
        <IconButton label="Wyloguj się" title="Wyloguj się" variant="ghost" size={40} onClick={() => void logout()} style={{ color: "var(--gg-text-muted)" }}>
          <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
        </IconButton>
      </div>
      <TutorialModal isOpen={tutorialOpen} onClose={() => setTutorialOpen(false)} onRun={onRunTour} />
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} screen={activeTab} />
      {dialog}
    </aside>
  );
});
