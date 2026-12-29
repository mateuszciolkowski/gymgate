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
  const notes: string[] = [];
  if (editing && unsaved) notes.push(draft ? "Niewysłane zmiany" : "Niezapisane zmiany");
  else if (editing && !place.doing) notes.push("Bez zmian");
  if (editing && place.forAll) notes.push("Zmianę zobaczą wszyscy");
  return (
    <div
      data-testid="admin-bar"
      className="px-5 py-2"
      style={{ background: editing ? "var(--gg-active-bg)" : "var(--gg-surface2)", borderBottom: `1px solid ${editing ? "var(--gg-active-border)" : "var(--gg-border)"}` }}
    >
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0 lg:flex lg:items-baseline lg:gap-4">
          <p className="m-0 text-[14px] font-bold truncate shrink-0" style={{ color: "var(--gg-text)" }}>{onExit ? "Narzędzia administratora" : "Zmieniasz jako administrator"}</p>
          {place && (
            <div role="status" className="min-w-0 text-[13px] lg:flex lg:items-baseline lg:gap-4" style={{ color: "var(--gg-text-sub)" }}>
              <p className="m-0 truncate">{place.doing ?? (editing ? "Edytujesz" : "Oglądasz")}: <strong style={{ color: "var(--gg-text)" }}>{place.name}</strong></p>
              {notes.length > 0 && (
                <p className="m-0 shrink-0">
                  {notes.map((note, i) => <span key={note}>{i > 0 && " · "}{i === 0 && unsaved ? <strong style={{ color: "var(--gg-text)" }}>{note}</strong> : note}</span>)}
                </p>
              )}
            </div>
          )}
        </div>
        {onExit && <Button variant="secondary" size="sm" className="shrink-0" style={{ minHeight: 44 }} onClick={onExit}>Wyjdź</Button>}
      </div>
    </div>
  );
}
