import { syncStatus } from "@/utils/syncStatus";
import { IconButton } from "@/components/ui/IconButton";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

/**
 * Sync status chip (#211), same text as the app: "Zsynchronizowano", "N zmian czeka" or "Offline".
 * Sits in the top strip of every screen; the error and offline banners stay as they are. On the main screens the
 * strip also holds the ☰ button that opens the drawer (#141).
 */
export function SyncStatusChip({ pending, online, onOpenMenu, className = "justify-end px-4 py-1" }: { pending: number; online: boolean; onOpenMenu?: () => void; className?: string }) {
  const status = syncStatus(pending, online);
  const synced = status.kind === "synced";
  const color = synced ? "var(--gg-text-muted)" : "var(--gg-active-border)";
  return (
    <div className={`flex items-center ${className}`} style={{ background: "var(--gg-bg)" }}>
      {onOpenMenu && (
        <IconButton label="Otwórz menu" variant="ghost" onClick={onOpenMenu} className="mr-auto" style={{ color: "var(--gg-text)" }}>
          <ThemedIcon id="menu" size={20}>
            <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <line x1="4" y1="7" x2="20" y2="7"/>
              <line x1="4" y1="12" x2="20" y2="12"/>
              <line x1="4" y1="17" x2="16" y2="17"/>
            </svg>
          </ThemedIcon>
        </IconButton>
      )}
      <span
        role="status"
        aria-live="polite"
        data-testid="sync-status-chip"
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label font-semibold"
        style={{ background: synced ? "transparent" : "var(--gg-active-bg)", color }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: synced ? "var(--gg-a1)" : color }} />
        {status.label}
      </span>
    </div>
  );
}
