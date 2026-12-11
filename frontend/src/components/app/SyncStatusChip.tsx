import { syncStatus } from "@/utils/syncStatus";

/**
 * Sync status chip (#211), same text as the app: "Zsynchronizowano", "N zmian czeka" or "Offline".
 * Sits in the top strip of every screen; the error and offline banners stay as they are.
 */
export function SyncStatusChip({ pending, online }: { pending: number; online: boolean }) {
  const status = syncStatus(pending, online);
  const synced = status.kind === "synced";
  const color = synced ? "var(--gg-tag-text)" : "var(--gg-active-border)";
  return (
    <div className="flex justify-end px-4 py-1" style={{ background: "var(--gg-bg)" }}>
      <span
        role="status"
        aria-live="polite"
        data-testid="sync-status-chip"
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
        style={{ background: synced ? "var(--gg-tag-bg)" : "var(--gg-active-bg)", color }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
        {status.label}
      </span>
    </div>
  );
}
