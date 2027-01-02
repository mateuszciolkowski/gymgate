import { useState, type ReactNode } from "react";
import { clientKey, type WorkoutSet } from "@/types";
import { SetEditor } from "./SetEditor";
import { ReservePicker } from "./ReservePicker";
import { formatNumber } from "@/utils/numberFormat";
import { fromKg, weightText, type WeightUnit } from "@/utils/weightUnit";
import { isTimedSet, reserveText, timeResult, timeText } from "@/utils/timedSets";
import { formatRest } from "@/utils/restTimer";
import { SwipeToDelete } from "./SwipeToDelete";

interface SetRowEditableProps {
  set: WorkoutSet;
  /** From `setPlaces`, shown as "Seria N"; the stored number has gaps after a delete. */
  position: number;
  itemId: string;
  onSave: (setId: string, data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null }) => void;
  onDelete: (itemId: string, setId: string) => void;
  /** Bodyweight exercise: the weight is the added load (ADR 039). */
  bodyweight?: boolean;
  /** How this machine is measured (ADR 085); the set itself is in kg. */
  unit?: WeightUnit;
  onUnitChange?: (unit: WeightUnit) => void;
  /** The best result so far, in a workout in progress (ADR 138). */
  record?: boolean;
  /** "600 kg? Ostatnio 60 kg.": the result may be mistyped (ADR 185). */
  doubt?: string | null;
  /** The option "Serie rozgrzewkowe" is on; a set marked before keeps its switch without it. */
  canWarmUp?: boolean;
  /** The set shows its reserve; never with the option "Zapas powtórzeń" off (ADR 159). */
  canRate?: boolean;
}

/** A saved set: tap to edit it; deleting is in the editor or a swipe (ADR 076), so the two targets cannot be mixed up. */
export function SetRowEditable({ set, position, itemId, onSave, onDelete, bodyweight, unit = "kg", onUnitChange, record, doubt = null, canWarmUp = false, canRate = false }: SetRowEditableProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isRating, setIsRating] = useState(false);

  const timed = isTimedSet(set);

  // An edit keeps the kind of the set, whatever the exercise is measured in now (ADR 128).
  const handleSave = (weight: number, value: number, warmUp?: boolean) => {
    const payload: Parameters<typeof onSave>[1] = {};
    if (weight !== Number(set.weight)) payload.weight = weight;
    if (timed && value !== set.durationSeconds) payload.durationSeconds = value;
    if (!timed && value !== set.repetitions) payload.repetitions = value;
    if (warmUp !== undefined && warmUp !== !!set.warmUp) payload.warmUp = warmUp;
    if (Object.keys(payload).length > 0) onSave(set.id, payload);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <SetEditor
        setNumber={position}
        defaultWeight={set.weight}
        timed={timed}
        warmUp={!timed && (canWarmUp || set.warmUp) ? !!set.warmUp : undefined}
        defaultReps={String(timed ? set.durationSeconds : set.repetitions)}
        cancelLabel="Anuluj edycję serii"
        bodyweight={bodyweight}
        unit={unit}
        onUnitChange={onUnitChange}
        onDelete={() => {
          setIsEditing(false);
          onDelete(itemId, set.id);
        }}
        onConfirm={handleSave}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  const rated = !timed && !set.warmUp && canRate;

  // Sets and whole exercises swipe-delete (ADR 014). The button lies under the whole row, so the reserve can be a button of its own on it.
  return (
    <>
    <SwipeToDelete onDelete={() => onDelete(itemId, set.id)}>
      <div data-set-key={clientKey(set)} className={`${SET_ROW} relative [&>*]:pointer-events-none`}>
      <button
        type="button"
        title="Edytuj serię"
        aria-label={`${set.warmUp ? "Edytuj rozgrzewkę" : `Edytuj serię ${position}`}: ${timed ? timeText(timeResult(set), unit) : `${weightText(set.weight, unit)} × ${set.repetitions}`}${record ? ", rekord" : ""}`}
        onClick={() => setIsEditing(true)}
        className="pointer-events-auto! absolute inset-0 z-[1] p-0 border-0 bg-transparent cursor-pointer"
      />
        <SetValues
          set={set}
          position={position}
          unit={unit}
          record={record}
          reserve={rated && (
            <button
              type="button"
              data-testid="set-reserve"
              aria-expanded={isRating}
              aria-label={`Seria ${position}, ${reserveOf(set) ?? "zapas nieznany"}, zmień`}
              onClick={() => setIsRating((on) => !on)}
              className="pointer-events-auto relative z-[2] shrink-0 min-h-11 -my-2 p-0 border-0 bg-transparent cursor-pointer flex items-center"
            >
              <span className="rounded-lg px-2 py-0.5 text-[13px] leading-5 whitespace-nowrap" style={{ color: "var(--gg-text-sub)", background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
                {reserveOf(set) ?? "zapas ?"}
              </span>
            </button>
          )}
        />
        <svg className="gg-icon shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--gg-text-muted)" }}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      </div>
    </SwipeToDelete>
    {doubt && (
      <p role="status" data-testid="set-doubt" className="m-0 -mt-2 pl-[38px] flex flex-wrap items-center gap-x-2 text-[13px] leading-5 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
        {doubt}
        <button type="button" onClick={() => setIsEditing(true)} className="min-h-11 px-2 -mx-2 border-0 bg-transparent cursor-pointer font-bold" style={{ color: "var(--gg-a2)", fontSize: "inherit" }}>
          Popraw
        </button>
      </p>
    )}
    {rated && isRating && (
      <ReservePicker
        value={set.repsInReserve ?? null}
        onPick={(left) => {
          if (left !== set.repsInReserve) onSave(set.id, { repsInReserve: left });
          setIsRating(false);
        }}
      />
    )}
    </>
  );
}

const reserveOf = (set: WorkoutSet) => (set.repsInReserve != null && !set.warmUp && !isTimedSet(set) ? `zapas ${reserveText(set.repsInReserve)}` : null);

const SET_ROW = "gg-set-row gg-look-setline flex items-center gap-2.5 w-full min-h-[48px] p-0";

/** "✓ Seria 2 … 67,5 kg × 8" (ADR 080). */
function SetValues({ set, position, unit, record, reserve }: { set: WorkoutSet; position: number; unit: WeightUnit; record?: boolean; reserve?: ReactNode }) {
  // With a reserve every row has the same two lines: "Seria 2 … 67,5 kg × 8", then the reserve and the record (ADR 158).
  const second = reserve || null;
  const badge = record && <span data-record="" className="gg-medal shrink-0 rounded-md px-1.5 py-0.5 text-label font-bold">Rekord</span>;
  return (
    <>
      {set.warmUp ? (
        <span aria-hidden="true" className="shrink-0 w-7 text-center text-[14px] font-bold" style={{ color: "var(--gg-a2)" }}>R</span>
      ) : (
      <svg className="shrink-0 mx-1.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--gg-a2)" }}>
        <polyline points="20 6 9 17 4 12" />
      </svg>
      )}
      <span className={second ? "shrink-0 self-start pt-1 flex flex-col items-start" : "shrink-0 flex items-center gap-2.5"}>
      <span className="gg-set-name shrink-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
        {set.warmUp ? "Rozgrzewka" : `Seria ${position}`}
      </span>
      {second ?? badge}
      </span>
      <span className={`flex-1 min-w-0 flex flex-col ${second ? "self-start pt-1" : ""}`}>
      <span className="gg-set-values flex items-center justify-end gap-1.5 num-tabular" style={{ color: "var(--gg-text)" }}>
        {(!isTimedSet(set) || Number(set.weight) > 0) && (
          <>
            <span className="gg-set-weight font-barlow font-extrabold text-[17px]">{formatNumber(fromKg(Number(set.weight), unit))}</span>
            <span className="gg-set-unit text-[13px] font-medium" style={{ color: "var(--gg-text-muted)" }}>{unit}</span>
            <span className="text-[14px] font-bold" style={{ color: "var(--gg-text-muted)" }}>{isTimedSet(set) ? "·" : "×"}</span>
          </>
        )}
        <span className="gg-set-reps font-barlow font-extrabold text-[17px]">{isTimedSet(set) ? formatRest(set.durationSeconds ?? 0) : set.repetitions}</span>
      </span>
      {second && <span className="h-7 flex items-center justify-end">{badge}</span>}
      </span>
    </>
  );
}

/** The same row in a finished workout, where nothing can be changed: always in kg, like the history. */
export function SetRowReadOnly({ set, position, canRate = false }: { set: WorkoutSet; position: number; canRate?: boolean }) {
  return (
    <div className={SET_ROW}>
      <SetValues
        set={set}
        position={position}
        unit="kg"
        reserve={canRate && reserveOf(set) && <span className="text-[13px] leading-7" style={{ color: "var(--gg-text-muted)" }}>{reserveOf(set)}</span>}
      />
    </div>
  );
}
