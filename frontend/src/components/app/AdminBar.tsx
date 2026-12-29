import { useSyncExternalStore } from "react";
import { useShownPlace } from "@/utils/adminPlace";
import { hasUnsavedForm, onlyDrafts, subscribeUnsaved } from "@/utils/leaveGuard";

/** Over the admin's screens (ADR 132): where they are, whether they look or edit, and whether something waits to be saved. */
export function AdminBar() {
  const place = useShownPlace();
  const unsaved = useSyncExternalStore(subscribeUnsaved, hasUnsavedForm);
  const draft = useSyncExternalStore(subscribeUnsaved, onlyDrafts);
  if (!place) return null;
  const { path, name, editing, doing, forAll } = place;
  return (
    <div
      role="status"
      data-testid="admin-bar"
      className="flex items-center gap-3 px-5 py-2"
      style={{ background: editing ? "var(--gg-active-bg)" : "var(--gg-surface2)", borderBottom: `1px solid ${editing ? "var(--gg-active-border)" : "var(--gg-border)"}` }}
    >
      <div className="flex-1 min-w-0">
        <p className="m-0 text-[12px] truncate" style={{ color: "var(--gg-text-sub)" }}>{path}</p>
        <p className="m-0 text-[14px] truncate" style={{ color: "var(--gg-text)" }}>
          {doing ?? (editing ? "Edytujesz" : "Oglądasz")}: <strong>{name}</strong>
        </p>
        {editing && forAll && <p className="m-0 text-[12px]" style={{ color: "var(--gg-text-sub)" }}>Zmianę zobaczą wszyscy</p>}
      </div>
      {editing && !doing && (
        <span className="shrink-0 text-[13px] font-bold" style={{ color: unsaved ? "var(--gg-text)" : "var(--gg-text-sub)" }}>
          {unsaved ? (draft ? "Niewysłane zmiany" : "Niezapisane zmiany") : "Bez zmian"}
        </span>
      )}
    </div>
  );
}
