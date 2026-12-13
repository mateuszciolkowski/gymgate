import { syncStatus } from "@/utils/syncStatus";

/**
 * Sync status chip (#211), same text as the app: "Zsynchronizowano", "N zmian czeka" or "Offline".
 * Sits in the top strip of every screen; the error and offline banners stay as they are. On the main screens the
 * strip also holds the ☰ button that opens the drawer (#141).
 */
export function SyncStatusChip({ pending, online, onOpenMenu }: { pending: number; online: boolean; onOpenMenu?: () => void }) {
  const status = syncStatus(pending, online);
  const synced = status.kind === "synced";
  const color = synced ? "var(--gg-text-muted)" : "var(--gg-active-border)";
  return (
    <div className="flex items-center justify-end px-4 py-1" style={{ background: "var(--gg-bg)" }}>
      {onOpenMenu && (
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Otwórz menu"
          className="hit-44 mr-auto flex items-center justify-center w-9 h-9 rounded-xl border-none cursor-pointer active:scale-95"
          style={{ background: "transparent", color: "var(--gg-text)" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <line x1="4" y1="7" x2="20" y2="7"/>
            <line x1="4" y1="12" x2="20" y2="12"/>
            <line x1="4" y1="17" x2="16" y2="17"/>
          </svg>
        </button>
      )}
      <span
        role="status"
        aria-live="polite"
        data-testid="sync-status-chip"
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
        style={{ background: synced ? "transparent" : "var(--gg-active-bg)", color }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: synced ? "var(--gg-a1)" : color }} />
        {status.label}
      </span>
    </div>
  );
}
