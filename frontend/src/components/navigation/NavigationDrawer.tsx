import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { IconButton } from "@/components/ui/IconButton";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useLogout } from "@/hooks/useLogout";
import { FeedbackModal, useShake } from "@/features/feedback";
import { coachApi, useIsCoach } from "@/features/coach/coachApi";
import type { TabType } from "@/types";
import type { Theme } from "@/hooks/useTheme";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import type { TourTopic } from "@/utils/tour";
import { menuItems, tutorialIcon } from "./menuItems";
import { TutorialModal } from "./TutorialModal";

const DRAWER_WIDTH = 330;
const OPEN_THRESHOLD = DRAWER_WIDTH * 0.35;
const CLOSE_THRESHOLD = DRAWER_WIDTH * 0.3;
const DRAG_START_SLOP = 8;
/** The strip at the left edge that opens the drawer: as wide as the page padding, so it covers no button. */
const EDGE_WIDTH = 20;

interface NavigationDrawerProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  activeTab: TabType;
  onNavigate: (tab: TabType) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  /** Starts a tutorial of "Samouczek" (ADR 116). */
  onRunTour: (topic: TourTopic) => void;
}

export const NavigationDrawer = memo(function NavigationDrawer({
  isOpen,
  onOpen,
  onClose,
  activeTab,
  onNavigate,
  onRunTour,
}: NavigationDrawerProps) {
  const { user } = useAuth();
  const isCoach = useIsCoach();
  // A coach may gain or lose trainees elsewhere: asked again each time the menu opens.
  useEffect(() => {
    if (isOpen && navigator.onLine) coachApi.me().catch(() => undefined);
  }, [isOpen]);
  const items = menuItems(isCoach);
  const { logout, dialog: logoutDialog } = useLogout();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  // Shake opens "Zgłoś uwagę" on devices where the sensor needs no permission (#145).
  useShake(() => setFeedbackOpen(true), !feedbackOpen);

  // Swipe-to-close: how far the drawer follows the finger to the left, null when it is not dragged.
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const touchStartX = useRef(0);
  const currentOffset = useRef<number | null>(null);

  // Swipe-to-open (#468): how far the finger pulled the closed drawer out, null when it does not.
  const [pull, setPull] = useState<number | null>(null);
  const edgeRef = useRef<HTMLDivElement>(null);
  const open = useRef(onOpen);
  useEffect(() => {
    open.current = onOpen;
  });
  useEffect(() => {
    const edge = edgeRef.current;
    if (!edge) return;
    let startX = 0;
    let pulled: number | null = null;
    const end = () => {
      pulled = null;
      setPull(null);
    };
    const start = (e: TouchEvent) => {
      // Without this an iPhone starts its own "back" from the same edge (#459). React's touchstart is passive, so it is a native listener.
      if (e.cancelable) e.preventDefault();
      startX = e.touches[0].clientX;
      pulled = null;
    };
    const move = (e: TouchEvent) => {
      const delta = e.touches[0].clientX - startX;
      if (delta <= DRAG_START_SLOP && pulled === null) return;
      pulled = Math.min(DRAWER_WIDTH, Math.max(0, delta));
      setPull(pulled);
    };
    const finish = () => {
      if ((pulled ?? 0) >= OPEN_THRESHOLD) open.current();
      end();
    };
    edge.addEventListener("touchstart", start, { passive: false });
    edge.addEventListener("touchmove", move, { passive: true });
    edge.addEventListener("touchend", finish);
    // The system took the touch over: the drawer goes back, it never stays halfway.
    edge.addEventListener("touchcancel", end);
    return () => {
      edge.removeEventListener("touchstart", start);
      edge.removeEventListener("touchmove", move);
      edge.removeEventListener("touchend", finish);
      edge.removeEventListener("touchcancel", end);
    };
  }, []);

  const isDragging = dragOffset !== null || pull !== null;
  const drawerTransform = isOpen ? `translateX(-${dragOffset ?? 0}px)` : pull !== null ? `translateX(calc(-100% + ${pull}px))` : "translateX(-100%)";
  const backdropOpacity = isOpen ? Math.max(0, 1 - (dragOffset ?? 0) / DRAWER_WIDTH) : (pull ?? 0) / DRAWER_WIDTH;

  const endDrag = useCallback(() => {
    currentOffset.current = null;
    setDragOffset(null);
  }, []);

  const handleBackdropTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    currentOffset.current = null;
  }, []);

  const handleBackdropTouchMove = useCallback((e: React.TouchEvent) => {
    const delta = touchStartX.current - e.touches[0].clientX;
    if (delta > DRAG_START_SLOP || currentOffset.current !== null) {
      currentOffset.current = Math.max(0, delta);
      setDragOffset(currentOffset.current);
    }
  }, []);

  const handleBackdropTouchEnd = useCallback(() => {
    const finalOffset = currentOffset.current ?? 0;
    endDrag();
    if (finalOffset >= CLOSE_THRESHOLD) onClose();
  }, [endDrag, onClose]);

  useBackLayer(isOpen, onClose, "dialog");
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // A closed drawer is off screen: keep it out of the accessibility tree and the tab order.
  const hidden = !isOpen;

  const initials = user
    ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase()
    : "?";

  const handleNavigate = useCallback(
    (tab: TabType) => {
      onNavigate(tab);
      onClose();
    },
    [onNavigate, onClose],
  );

  const handleLogout = useCallback(() => {
    logout();
    onClose();
  }, [logout, onClose]);

  return (
    <>
      {/* The left edge pulls the drawer out on every screen (#468). Above the bottom bar the strip ends. */}
      <div
        ref={edgeRef}
        data-testid="drawer-edge"
        className="absolute left-0 top-0 z-[35]"
        style={{ width: EDGE_WIDTH, bottom: 80, touchAction: "none", pointerEvents: isOpen ? "none" : "auto" }}
        aria-hidden="true"
      />
      {/* Backdrop */}
      <div
        className="absolute inset-0 z-40"
        style={{
          background: "rgba(0,0,0,0.6)",
          backdropFilter: "blur(2px)",
          opacity: backdropOpacity,
          pointerEvents: isOpen ? "auto" : "none",
          transition: isDragging ? "none" : "opacity 0.3s",
          touchAction: "none",
        }}
        onClick={onClose}
        onTouchStart={isOpen ? handleBackdropTouchStart : undefined}
        onTouchMove={isOpen ? handleBackdropTouchMove : undefined}
        onTouchEnd={isOpen ? handleBackdropTouchEnd : undefined}
        // The system took the touch over (its own gesture, a call): no touchend comes.
        onTouchCancel={endDrag}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div
        className="gg-drawer gg-look-drawer absolute top-0 left-0 bottom-0 z-50 flex flex-col"
        style={{
          width: "82%",
          maxWidth: DRAWER_WIDTH,
          transform: drawerTransform,
          transition: isDragging ? "none" : "transform 0.3s",
          boxShadow: isOpen || isDragging ? "8px 0 40px rgba(0,0,0,0.45)" : "none",
          willChange: "transform",
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Menu nawigacyjne"
        aria-hidden={hidden || undefined}
        inert={hidden}
      >
        {/* Close button. The wrapper is positioned, not the button: `.hit-44` makes every IconButton position: relative. */}
        <div className="absolute top-4 right-4">
          <IconButton
            label="Zamknij menu"
            size={40}
            onClick={onClose}
            style={{ borderRadius: "var(--gg-radius-full)", color: "var(--gg-text-muted)" }}
          >
            <ThemedIcon id="close" size={16}>
              <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </ThemedIcon>
          </IconButton>
        </div>

        {/* User profile */}
        <div className="px-6 pt-14 pb-6 border-b" style={{ borderColor: "var(--gg-border)" }}>
          <div
            className="flex items-center justify-center rounded-2xl font-barlow font-bold text-[var(--gg-on-accent)] mb-3"
            style={{
              width: 48,
              height: 48,
              fontSize: 18,
              background: "var(--gg-btn-bg)",
            }}
          >
            {initials}
          </div>
          {user && (
            <>
              <div
                className="font-barlow font-extrabold truncate"
                style={{ fontSize: 18, color: "var(--gg-text)" }}
              >
                {user.firstName} {user.lastName}
              </div>
              <div className="mt-0.5 text-[12px] truncate" style={{ color: "var(--gg-text-muted)" }}>
                {user.email}
              </div>
            </>
          )}
        </div>

        {/* Navigation items */}
        <nav className="flex flex-col px-3 py-3 gap-1">
          {items.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className="gg-list-row flex items-center gap-3.5 w-full text-left rounded-xl border-none cursor-pointer transition-all duration-150"
                style={{
                  padding: "12px 14px",
                  background: isActive ? "var(--gg-surface2)" : "transparent",
                }}
              >
                <span style={{ color: isActive ? "var(--gg-a2)" : "var(--gg-text-muted)" }}>
                  {item.icon}
                </span>
                <span
                  className="font-barlow font-bold"
                  style={{ fontSize: 15, color: isActive ? "var(--gg-text)" : "var(--gg-text-sub)" }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
          <button
            onClick={() => {
              onClose();
              setTutorialOpen(true);
            }}
            className="gg-list-row flex items-center gap-3.5 w-full text-left rounded-xl border-none cursor-pointer transition-all duration-150"
            style={{ padding: "12px 14px", background: "transparent" }}
          >
            <span style={{ color: "var(--gg-text-muted)" }}>{tutorialIcon}</span>
            <span className="font-barlow font-bold" style={{ fontSize: 15, color: "var(--gg-text-sub)" }}>
              Samouczek
            </span>
          </button>
          <button
            onClick={() => {
              onClose();
              setFeedbackOpen(true);
            }}
            className="gg-list-row flex items-center gap-3.5 w-full text-left rounded-xl border-none cursor-pointer transition-all duration-150"
            style={{ padding: "12px 14px", background: "transparent" }}
          >
            <span style={{ color: "var(--gg-text-muted)" }}>
              <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
              </svg>
            </span>
            <span className="font-barlow font-bold" style={{ fontSize: 15, color: "var(--gg-text-sub)" }}>
              Zgłoś uwagę
            </span>
          </button>
        </nav>

        <div className="flex-1" />

        {/* Logout */}
        <div className="px-3 pb-3">
          <button
            onClick={handleLogout}
            className="gg-list-row flex items-center gap-4 w-full text-left rounded-[12px] border-none cursor-pointer transition-all duration-150"
            style={{ padding: "15px 18px" }}
          >
            <span style={{ color: "var(--gg-error)" }}>
              <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </span>
            <span className="font-barlow font-bold text-[17px]" style={{ color: "var(--gg-error)" }}>
              Wyloguj się
            </span>
          </button>
        </div>

        {/* Version */}
        <div className="px-7 pb-7 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
          GymGate v{__APP_VERSION__}
        </div>
      </div>
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} screen={activeTab} />
      <TutorialModal isOpen={tutorialOpen} onClose={() => setTutorialOpen(false)} onRun={onRunTour} />
      {logoutDialog}
    </>
  );
});
