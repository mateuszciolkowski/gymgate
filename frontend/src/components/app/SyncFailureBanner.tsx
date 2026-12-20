import type { SyncOperation } from "@/utils/localStore";

const ENTITY_LABELS: Record<SyncOperation["entity"], string> = {
  workout: "treningu",
  workoutItem: "ćwiczenia w treningu",
  set: "serii",
  exercise: "ćwiczenia",
  plan: "planu",
  gym: "siłowni",
  gymMachine: "maszyny",
};

const ACTION_LABELS: Record<SyncOperation["type"], string> = {
  create: "Zapisanie",
  update: "Aktualizacja",
  delete: "Usunięcie",
};

function describeOperation(op: SyncOperation): string {
  return `${ACTION_LABELS[op.type]} ${ENTITY_LABELS[op.entity]}`;
}

interface SyncFailureBannerProps {
  operations: SyncOperation[];
  onRetry: () => void;
  onDismiss: () => void;
  isOnline: boolean;
}

export function SyncFailureBanner({ operations, onRetry, onDismiss, isOnline }: SyncFailureBannerProps) {
  const unique = [...new Set(operations.map(describeOperation))];

  return (
    <div
      className="px-4 py-2.5"
      style={{
        background: "var(--gg-active-bg)",
        borderBottom: "1px solid var(--gg-active-border)",
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-label font-semibold" style={{ color: "var(--gg-active-border)" }}>
            Nie udało się zsynchronizować zmian:
          </p>
          <ul className="mt-0.5">
            {unique.map((desc) => (
              <li key={desc} className="text-label" style={{ color: "var(--gg-text-sub)" }}>
                · {desc}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 gap-3 mt-0.5">
          <button
            onClick={onRetry}
            disabled={!isOnline}
            title={isOnline ? undefined : "Dostępne po powrocie online"}
            className="hit-44 text-label font-bold border-none bg-transparent"
            style={{
              color: "var(--gg-active-border)",
              opacity: isOnline ? 1 : 0.4,
              cursor: isOnline ? "pointer" : "not-allowed",
            }}
          >
            Ponów
          </button>
          <button
            onClick={onDismiss}
            className="hit-44 text-label font-medium border-none bg-transparent cursor-pointer"
            style={{ color: "var(--gg-text-muted)" }}
          >
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
}
