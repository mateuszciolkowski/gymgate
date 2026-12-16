interface ExerciseNotesProps {
  /** The saved note as shown (updated at once on save). */
  notes: string;
  canEdit: boolean;
  editing: boolean;
  value: string;
  onChangeValue: (value: string) => void;
  onStartEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
}

/** The exercise note: the editor while editing, else the saved note (click to edit). */
export function ExerciseNotes({ notes, canEdit, editing, value, onChangeValue, onStartEdit, onCancel, onSave }: ExerciseNotesProps) {
  if (editing) {
    return (
      <div
        className="mt-3 rounded-2xl p-3.5 transition-all"
        style={{
          background: "var(--gg-surface2)",
          border: "1.5px solid var(--gg-a1)",
          boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
        }}
      >
        <div className="flex items-center gap-1.5 mb-2">
          <span className="text-[12px] font-bold" style={{ color: "var(--gg-text)" }}>
            Notatka do ćwiczenia
          </span>
        </div>

        <textarea
          value={value}
          onChange={(e) => onChangeValue(e.target.value)}
          rows={2}
          placeholder="Wpisz notatkę..."
          autoFocus
          className="w-full p-2.5 rounded-xl text-[13px] outline-none transition-colors"
          style={{
            color: "var(--gg-text)",
            background: "var(--gg-surface)",
            border: "1px solid var(--gg-border-med)",
            resize: "none",
            fontFamily: "inherit",
          }}
        />

        <div className="flex gap-2 mt-2.5">
          <button
            onClick={onCancel}
            className="py-2 px-3 rounded-xl text-[12px] font-bold cursor-pointer border-none transition-colors"
            style={{ background: "var(--gg-surface3)", color: "var(--gg-text-muted)" }}
          >
            Anuluj
          </button>
          <button
            onClick={onSave}
            className="flex-1 py-2 px-3 rounded-xl text-[12px] font-bold cursor-pointer border-none text-[var(--gg-on-accent)] transition-transform active:scale-95 shadow-sm"
            style={{ background: "var(--gg-btn-bg)" }}
          >
            Zapisz notatkę
          </button>
        </div>
      </div>
    );
  }
  if (!notes) return null;
  return (
    <div
      onClick={() => canEdit && onStartEdit()}
      className={`mt-2.5 rounded-xl text-[12px] p-3 flex items-start gap-2 ${canEdit ? "cursor-pointer" : ""}`}
      style={{
        background: "var(--gg-surface2)",
        border: "1px solid var(--gg-border)",
      }}
      title={canEdit ? "Kliknij, aby edytować notatkę" : undefined}
    >
      <div className="flex-1 min-w-0">
        <span className="font-bold block mb-0.5 text-label" style={{ color: "var(--gg-text-muted)" }}>
          Notatka:
        </span>
        <p className="m-0 font-medium leading-relaxed" style={{ color: "var(--gg-text)" }}>
          {notes}
        </p>
      </div>
    </div>
  );
}
