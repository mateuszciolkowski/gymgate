/**
 * Text of the sync status chip (#211). Mirrors `frontend/src/utils/syncStatus.ts`; both run the same cases from
 * `shared/parity/syncStatus.json`.
 */

export type SyncStatusKind = "synced" | "pending" | "offline";

export interface SyncStatus {
  kind: SyncStatusKind;
  label: string;
}

/** "1 zmiana czeka" / "2 zmiany czekają" / "5 zmian czeka" (12-14 and 5+ take the genitive plural). */
export function pendingChangesLabel(pending: number): string {
  if (pending === 1) return "1 zmiana czeka";
  const lastTwo = pending % 100;
  const last = pending % 10;
  if (last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return `${pending} zmiany czekają`;
  return `${pending} zmian czeka`;
}

export function syncStatus(pending: number, online: boolean): SyncStatus {
  if (!online) return { kind: "offline", label: pending > 0 ? `Offline · ${pendingChangesLabel(pending)}` : "Offline" };
  if (pending > 0) return { kind: "pending", label: pendingChangesLabel(pending) };
  return { kind: "synced", label: "Zsynchronizowano" };
}
