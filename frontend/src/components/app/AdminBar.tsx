import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import { useShownPlace } from "@/utils/adminPlace";
import { hasUnsavedForm, onlyDrafts, subscribeUnsaved } from "@/utils/leaveGuard";

/**
 * Over the admin's screens (ADR 132): whether they look or edit, and whether something waits to be saved.
 * `onExit` = inside "Narzędzia administratora", where it is always shown; outside only while shared content is edited.
 */
export function AdminBar({ onExit }: { onExit?: () => void }) {
  const place = useShownPlace();
  const unsaved = useSyncExternalStore(subscribeUnsaved, hasUnsavedForm);
  const draft = useSyncExternalStore(subscribeUnsaved, onlyDrafts);
  if (!place && !onExit) return null;
  const editing = !!place?.editing;
  return (
    <div
      data-testid="admin-bar"
      className="px-5 py-2"
      style={{ background: editing ? "var(--gg-active-bg)" : "var(--gg-surface2)", borderBottom: `1px solid ${editing ? "var(--gg-active-border)" : "var(--gg-border)"}` }}
    >
      <div className="flex items-center gap-3">
        <p className="flex-1 min-w-0 m-0 text-[14px] font-bold truncate" style={{ color: "var(--gg-text)" }}>{onExit ? "Narzędzia administratora" : "Zmieniasz jako administrator"}</p>
        {onExit && <Button variant="secondary" size="sm" onClick={onExit}>Wyjdź</Button>}
      </div>
      {place && (
        <div role="status" className="mt-1 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          <p className="m-0 flex items-baseline gap-3">
            <span className="flex-1 min-w-0 truncate">{place.doing ?? (editing ? "Edytujesz" : "Oglądasz")}: <strong style={{ color: "var(--gg-text)" }}>{place.name}</strong></span>
            {editing && (unsaved || !place.doing) && (
              <span className="shrink-0 font-bold" style={{ color: unsaved ? "var(--gg-text)" : undefined }}>{unsaved ? (draft ? "Niewysłane zmiany" : "Niezapisane zmiany") : "Bez zmian"}</span>
            )}
          </p>
          {editing && place.forAll && <p className="m-0 text-[12px]">Zmianę zobaczą wszyscy</p>}
        </div>
      )}
    </div>
  );
}
