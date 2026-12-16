import { SwipeToDelete } from "./SwipeToDelete";
import { useState, useEffect, memo } from "react";
import { clientKey, type ExerciseStats, type WorkoutItem } from "@/types";
import { SetRowEditable } from "./SetRowEditable";
import { SetEditor } from "./SetEditor";
import { SuggestionChips, type DraftValues } from "./SuggestionChips";
import { adviceText, exerciseRepRange, exerciseTargetSets, progressionAdvice, suggestedSet, type ExerciseHistory } from "@/utils/progression";
import { loadProgressionSettings, loadWeightStep } from "@/utils/progressionStore";
import { formatNumber } from "@/utils/numberFormat";
import { WorkoutItemHeader } from "./WorkoutItemHeader";
import { ExerciseInsights } from "./ExerciseInsights";
import { ExerciseNotes } from "./ExerciseNotes";
import { ExerciseSwapModal } from "./ExerciseSwapModal";

interface PreviousSetData {
  setNumber: number;
  weight: string;
  repetitions: number;
}

interface WorkoutItemCardProps {
  item: WorkoutItem;
  exerciseNumber: number;
  isCompleted: boolean;
  isEditMode?: boolean;
  isExpanded: boolean;
  stats?: ExerciseStats;
  lastSetsSummary?: string;
  lastExerciseNote?: string;
  previousSets?: PreviousSetData[];
  /** Earlier sessions for the progression assistant; only while the workout is in progress. */
  history?: ExerciseHistory;
  /** Exercises of the same plan slot this one can be swapped to (#295). */
  swapOptions?: { id: string; name: string }[];
  /** "Zamień": replace the item with another exercise. */
  onSwap?: (itemId: string, exerciseId: string) => void;
  /** Receives `clientKey(item)`, which survives the temp-to-server id swap. */
  onToggleExpand: (key: string) => void;
  onUpdateSet: (setId: string, data: { weight?: number; repetitions?: number }) => void;
  onDeleteSet: (itemId: string, setId: string) => void;
  onAddSet: (itemId: string, data: { weight: number; repetitions: number; setNumber: number }) => void;
  /** The bin button, or the card swiped right (ADR 015); "Cofnij" follows (ADR 023). */
  onDeleteExercise: (itemId: string) => void;
  onUpdateExerciseNotes: (itemId: string, notes: string) => Promise<void>;
}

export const WorkoutItemCard = memo(
  function WorkoutItemCard({
    item,
    exerciseNumber,
    isCompleted,
    isEditMode,
    isExpanded,
    stats,
    lastSetsSummary,
    lastExerciseNote,
    previousSets,
    history,
    swapOptions,
    onSwap,
    onToggleExpand,
    onUpdateSet,
    onDeleteSet,
    onAddSet,
    onDeleteExercise,
    onUpdateExerciseNotes,
  }: WorkoutItemCardProps) {
    const [isEditingNotes, setIsEditingNotes] = useState(false);
    const [editNotesValue, setEditNotesValue] = useState(item.notes ?? "");
    const [displayedNotes, setDisplayedNotes] = useState(item.notes ?? "");
    const canEdit = !isCompleted || isEditMode;
    const [isSwapOpen, setIsSwapOpen] = useState(false);
    // Only before the first set: once sets are logged the exercise was done (#295).
    const canSwap = !isCompleted && item.sets.length === 0 && !!onSwap && !!swapOptions?.length;

    const nextSetNumber = Math.max(0, ...item.sets.map((s) => s.setNumber)) + 1;
    const matchingPreviousForDraft = previousSets?.find((ps) => ps.setNumber === nextSetNumber);

    // "Jak ostatnio": the last set of this exercise here; else the same-numbered set of the previous session; else the stats.
    const lastValues = (): DraftValues => {
      const lastSet = item.sets[item.sets.length - 1];
      if (lastSet) return { weight: String(Math.max(Number(lastSet.weight), 0)), reps: String(lastSet.repetitions) };
      if (matchingPreviousForDraft) return { weight: matchingPreviousForDraft.weight, reps: String(matchingPreviousForDraft.repetitions) };
      return { weight: String(stats?.lastWeight ?? 0), reps: String(stats?.lastReps ?? 1) };
    };

    const [draftSet, setDraftSet] = useState<DraftValues | null>(item.sets.length === 0 && canEdit ? lastValues : null);
    const settings = loadProgressionSettings();
    const targetSets = exerciseTargetSets(item.exerciseId, settings).sets;
    const stored = isExpanded && canEdit ? settings : null;
    // The exercise's own rep range (#137) and set count (#304) replace the device-wide ones.
    const progression = stored && { ...stored, ...exerciseRepRange(item.exercise, stored.ranges), targetSets };
    const advice = progression?.enabled ? progressionAdvice(history, progression, loadWeightStep()) : null;
    const adviceCopy = advice && adviceText(advice, history?.weeklySets ?? null);
    const suggestion = progression && advice && history ? suggestedSet(advice, history.sessions[0], nextSetNumber, progression) : null;

    // One tap saves the set (#167); without any known values the editor opens instead of saving 0 kg × 1.
    const addSetNow = (v: DraftValues) => onAddSet(item.id, { weight: Number(v.weight), repetitions: Number(v.reps), setNumber: nextSetNumber });
    const hasLastValues = item.sets.length > 0 || !!matchingPreviousForDraft || !!stats;

    const noteToDisplay = item.previousNote ?? lastExerciseNote;

    // With the editor open a chip fills it; otherwise it saves the set, and shows only when the assistant wants more.
    const chips = (draftSet || suggestion) && canEdit && !!previousSets?.length && (
      <SuggestionChips last={lastValues()} suggested={suggestion} current={draftSet} showSuggested={progression?.enabled === true} onPick={draftSet ? setDraftSet : addSetNow} />
    );

    useEffect(() => {
      if (!isEditingNotes) setEditNotesValue(item.notes ?? "");
    }, [item.notes, isEditingNotes]);

    useEffect(() => {
      setDisplayedNotes(item.notes ?? "");
    }, [item.notes]);

    useEffect(() => {
      if (!isExpanded) setDraftSet(null);
    }, [isExpanded]);

    const handleSaveExerciseNotes = async () => {
      const notes = editNotesValue.trim();
      setDisplayedNotes(notes);
      setIsEditingNotes(false);
      await onUpdateExerciseNotes(item.id, notes);
    };

    const card = (
      <div
        className="overflow-hidden gg-card gg-band transition-all"
        style={{ background: "var(--gg-surface)", border: "var(--gg-card-border-width) solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}
      >
        <WorkoutItemHeader
          item={item}
          exerciseNumber={exerciseNumber}
          targetSets={targetSets}
          isExpanded={isExpanded}
          canEdit={!!canEdit}
          canSwap={canSwap}
          noteToDisplay={noteToDisplay}
          onToggle={() => onToggleExpand(clientKey(item))}
          onOpenSwap={() => setIsSwapOpen(true)}
          onDelete={() => onDeleteExercise(item.id)}
        />

        {isExpanded && (
          <div className="px-4 pb-4 pt-1 border-t" style={{ borderColor: "var(--gg-border)" }}>
            <ExerciseInsights stats={stats} lastSetsSummary={lastSetsSummary} adviceCopy={adviceCopy} />


            {/* Sets list */}
            {item.sets.length === 0 && !draftSet ? (
              <div className="text-center py-4 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
                Brak zapisanych serii.
                {chips && <div className="mt-3">{chips}</div>}
              </div>
            ) : (
              <div className="flex flex-col gap-2 mb-3">
                {item.sets.map((set) => {
                  return canEdit ? (
                    <SetRowEditable
                      key={clientKey(set)}
                      set={set}
                      itemId={item.id}
                      onSave={onUpdateSet}
                      onDelete={onDeleteSet}
                    />
                  ) : (
                    <div
                      key={clientKey(set)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5"
                      style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
                    >
                      <span className="text-[12px] num-tabular font-bold w-6 text-center shrink-0" style={{ color: "var(--gg-text-muted)" }}>
                        #{set.setNumber}
                      </span>
                      <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 num-tabular" style={{ color: "var(--gg-text)" }}>
                        <span className="font-barlow font-extrabold text-[18px]">{formatNumber(set.weight)}</span>
                        <span className="text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>kg</span>
                        <span className="text-[14px] px-0.5 font-bold opacity-40">×</span>
                        <span className="font-barlow font-extrabold text-[18px]">{set.repetitions}</span>
                        <span className="text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>powt.</span>
                      </div>
                    </div>
                  );
                })}

                {chips}
                {draftSet && canEdit && (
                  <SetEditor
                    key={`${draftSet.weight}|${draftSet.reps}`}
                    setNumber={nextSetNumber}
                    defaultWeight={draftSet.weight}
                    defaultReps={draftSet.reps}
                    onConfirm={(w, r) => {
                      onAddSet(item.id, { weight: w, repetitions: r, setNumber: nextSetNumber });
                      setDraftSet(null);
                    }}
                    onCancel={() => setDraftSet(null)}
                  />
                )}
              </div>
            )}

            {/* Bottom actions */}
            {canEdit && (
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  onClick={() => {
                    if (draftSet) return;
                    if (hasLastValues) addSetNow(lastValues());
                    else setDraftSet(lastValues());
                  }}
                  disabled={!!draftSet}
                  className="py-2.5 rounded-xl text-[13px] font-bold cursor-pointer transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    background: "var(--gg-surface2)",
                    border: "1px solid var(--gg-border-med)",
                    color: "var(--gg-a2)",
                  }}
                >
                  + Dodaj serię
                </button>
                <button
                  onClick={() => setIsEditingNotes((prev) => !prev)}
                  className="py-2.5 rounded-xl text-[13px] font-bold cursor-pointer transition-all active:scale-[0.98]"
                  style={{
                    background: "var(--gg-surface2)",
                    border: "1px solid var(--gg-border)",
                    color: "var(--gg-text-sub)",
                  }}
                >
                  {isEditingNotes ? "Ukryj notatki" : "Notatki"}
                </button>
              </div>
            )}

            <ExerciseNotes
              notes={displayedNotes}
              canEdit={!!canEdit}
              editing={isEditingNotes}
              value={editNotesValue}
              onChangeValue={setEditNotesValue}
              onStartEdit={() => setIsEditingNotes(true)}
              onCancel={() => { setEditNotesValue(item.notes ?? ""); setIsEditingNotes(false); }}
              onSave={handleSaveExerciseNotes}
            />
          </div>
        )}
      </div>
    );
    // Outside the card: portal events still bubble through the React tree, and the header would toggle.
    const swapModal = canSwap && (
      <ExerciseSwapModal isOpen={isSwapOpen} options={swapOptions!} onClose={() => setIsSwapOpen(false)} onPick={(exerciseId) => onSwap!(item.id, exerciseId)} />
    );
    // A collapsed card swipes as a whole; an expanded one only lets its sets swipe (the wrapper stays, so the card keeps its state).
    return (
      <>
        {canEdit ? <SwipeToDelete disabled={isExpanded} onDelete={() => onDeleteExercise(item.id)}>{card}</SwipeToDelete> : card}
        {swapModal}
      </>
    );
  },
  (prevProps, nextProps) => {
    if (prevProps === nextProps) return true;
    if (prevProps.exerciseNumber !== nextProps.exerciseNumber) return false;
    if (prevProps.isCompleted !== nextProps.isCompleted) return false;
    if (prevProps.isEditMode !== nextProps.isEditMode) return false;
    if (prevProps.isExpanded !== nextProps.isExpanded) return false;
    const pi = prevProps.item;
    const ni = nextProps.item;
    if (pi.exerciseId !== ni.exerciseId) return false;
    if (pi.exercise.name !== ni.exercise.name) return false;
    if ((pi.notes ?? null) !== (ni.notes ?? null)) return false;
    if ((pi.previousNote ?? null) !== (ni.previousNote ?? null)) return false;
    if (pi.sets.length !== ni.sets.length) return false;
    for (let i = 0; i < pi.sets.length; i++) {
      const ps = pi.sets[i];
      const ns = ni.sets[i];
      if (ps.setNumber !== ns.setNumber) return false;
      if (ps.weight !== ns.weight) return false;
      if (ps.repetitions !== ns.repetitions) return false;
    }
    const ps = prevProps.stats;
    const ns = nextProps.stats;
    if ((!ps && ns) || (ps && !ns)) return false;
    if (ps && ns) {
      if (ps.maxWeight !== ns.maxWeight) return false;
      if (ps.lastWeight !== ns.lastWeight) return false;
      if (ps.totalWorkouts !== ns.totalWorkouts) return false;
    }
    if (prevProps.lastSetsSummary !== nextProps.lastSetsSummary) return false;
    if ((prevProps.lastExerciseNote ?? null) !== (nextProps.lastExerciseNote ?? null)) return false;
    if (prevProps.previousSets !== nextProps.previousSets) return false;
    if (prevProps.history !== nextProps.history) return false;
    if (prevProps.onSwap !== nextProps.onSwap) return false;
    const swapIds = (p: WorkoutItemCardProps) => (p.swapOptions ?? []).map((o) => `${o.id}:${o.name}`).join("|");
    if (swapIds(prevProps) !== swapIds(nextProps)) return false;
    return true;
  },
);
