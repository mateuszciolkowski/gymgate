import { memo, useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { IconButton } from "@/components/ui/IconButton";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useLogout } from "@/hooks/useLogout";
import { FeedbackModal, useShake } from "@/features/feedback";
import { coachApi, useIsCoach } from "@/features/coach/coachApi";
import type { TabType } from "@/types";
import type { Theme } from "@/hooks/useTheme";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

const DRAWER_WIDTH = 330;
const OPEN_THRESHOLD = DRAWER_WIDTH * 0.35;
const CLOSE_THRESHOLD = DRAWER_WIDTH * 0.3;
const DRAG_START_SLOP = 8;
/** The strip at the left edge that opens the drawer: as wide as the page padding, so it covers no button. */
const EDGE_WIDTH = 20;

const drawerItems: { id: TabType; label: string; icon: ReactElement }[] = [
  {
    id: "home",
    label: "Start",
    icon: (
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
        <polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
    ),
  },
  {
    id: "trainings",
    label: "Historia treningów",
    icon: (
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
    ),
  },
  {
    id: "exercises",
    label: "Ćwiczenia",
    icon: (
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <line x1="8.5" y1="12" x2="15.5" y2="12"/>
        <line x1="5" y1="8.5" x2="5" y2="15.5"/>
        <line x1="7.5" y1="7" x2="7.5" y2="17"/>
        <line x1="16.5" y1="7" x2="16.5" y2="17"/>
        <line x1="19" y1="8.5" x2="19" y2="15.5"/>
      </svg>
    ),
  },
  {
    id: "stats",
    label: "Statystyki",
    icon: (
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="13" width="4" height="7" rx="1"/>
        <rect x="10" y="8" width="4" height="12" rx="1"/>
        <rect x="17" y="4" width="4" height="16" rx="1"/>
      </svg>
    ),
  },
  {
    id: "plans",
    label: "Plany treningowe",
    icon: (
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
        <rect x="9" y="3" width="6" height="4" rx="1"/>
        <line x1="9" y1="12" x2="15" y2="12"/>
        <line x1="9" y1="16" x2="13" y2="16"/>
      </svg>
    ),
  },
  {
    id: "menu",
    label: "Ustawienia",
    icon: (
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
      </svg>
    ),
  },
];

/** Only for a coach (ADR 074), above "Ustawienia". */
const clientsItem: (typeof drawerItems)[number] = {
  id: "clients",
  label: "Podopieczni",
  icon: (
    <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3.5"/>
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/>
      <path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.5c2.1.8 3.5 2.8 3.5 5.5"/>
    </svg>
  ),
};

interface NavigationDrawerProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  activeTab: TabType;
  onNavigate: (tab: TabType) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
}

export const NavigationDrawer = memo(function NavigationDrawer({
  isOpen,
  onOpen,
  onClose,
  activeTab,
  onNavigate,
}: NavigationDrawerProps) {
  const { user } = useAuth();
  const isCoach = useIsCoach();
  // A coach may gain or lose trainees elsewhere: asked again each time the menu opens.
  useEffect(() => {
    if (isOpen && navigator.onLine) coachApi.me().catch(() => undefined);
  }, [isOpen]);
  const items = isCoach ? [...drawerItems.slice(0, -1), clientsItem, ...drawerItems.slice(-1)] : drawerItems;
  const { logout, dialog: logoutDialog } = useLogout();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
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
      {logoutDialog}
    </>
  );
});
