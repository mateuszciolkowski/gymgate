import { useState } from "react";
import { clientKey, type WorkoutSet } from "@/types";
import { SetEditor } from "./SetEditor";
import { formatNumber } from "@/utils/numberFormat";
import { SwipeToDelete } from "./SwipeToDelete";

interface SetRowEditableProps {
  set: WorkoutSet;
  itemId: string;
  onSave: (setId: string, data: { weight?: number; repetitions?: number }) => void;
  onDelete: (itemId: string, setId: string) => void;
  /** Bodyweight exercise: the weight is the added load (ADR 039). */
  bodyweight?: boolean;
}

export function SetRowEditable({ set, itemId, onSave, onDelete, bodyweight }: SetRowEditableProps) {
  const [isEditing, setIsEditing] = useState(false);

  const handleSave = (weight: number, reps: number) => {
    const payload: { weight?: number; repetitions?: number } = {};
    if (weight !== Number(set.weight)) payload.weight = weight;
    if (reps !== set.repetitions) payload.repetitions = reps;
    if (Object.keys(payload).length > 0) onSave(set.id, payload);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <SetEditor
        setNumber={set.setNumber}
        defaultWeight={set.weight}
        defaultReps={set.repetitions.toString()}
        cancelLabel="Anuluj edycję serii"
        bodyweight={bodyweight}
        onConfirm={handleSave}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  // Sets and whole exercises swipe-delete (ADR 014).
  return (
    <SwipeToDelete onDelete={() => onDelete(itemId, set.id)}>
    <div
      data-set-key={clientKey(set)}
      className="gg-set-row gg-look-row flex items-center gap-2 w-full rounded-xl px-3 py-2.5 transition-colors group"
    >
      <span
        className="gg-index text-[12px] font-bold w-6 shrink-0 text-center num-tabular"
        style={{ color: "var(--gg-text-muted)" }}
      >
        #{set.setNumber}
      </span>

      {/* Set details */}
      <div
        onClick={() => setIsEditing(true)}
        className="flex-1 min-w-0 flex items-center justify-center gap-1.5 cursor-pointer num-tabular"
        style={{ color: "var(--gg-text)" }}
        title="Kliknij, aby edytować"
      >
        <span className="gg-set-weight font-barlow font-extrabold text-[18px]">{formatNumber(set.weight)}</span>
        <span className="gg-set-unit text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>kg</span>
        <span className="text-[14px] px-0.5 font-bold opacity-40">×</span>
        <span className="gg-set-reps font-barlow font-extrabold text-[18px]">{set.repetitions}</span>
        <span className="gg-set-unit text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>powt.</span>
      </div>

      {/* Action controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={() => setIsEditing(true)}
          className="gg-icon-btn gg-look-fill3 hit-44 w-7 h-7 sm:w-8 sm:h-8 rounded-lg border-none cursor-pointer flex items-center justify-center transition-colors"
          style={{ color: "var(--gg-text-sub)" }}
          title="Edytuj serię"
        >
          <svg className="gg-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
        <button
          onClick={() => onDelete(itemId, set.id)}
          className="gg-icon-btn gg-look-fill3 hit-44 w-7 h-7 sm:w-8 sm:h-8 rounded-lg border-none cursor-pointer flex items-center justify-center transition-colors"
          style={{ color: "var(--gg-text-muted)" }}
          title="Usuń serię"
        >
          <svg className="gg-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>
          </svg>
        </button>
      </div>
    </div>
    </SwipeToDelete>
  );
}
