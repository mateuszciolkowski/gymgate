import { SwipeToDelete } from "./SwipeToDelete";
import { useState, useEffect, useRef, memo } from "react";
import { clientKey, type ExerciseStats, type WorkoutItem } from "@/types";
import { SetRowEditable } from "./SetRowEditable";
import { SetEditor } from "./SetEditor";
import { SuggestionChips, type DraftValues } from "./SuggestionChips";
import { adviceText, exerciseRepRange, exerciseTargetSets, progressionAdvice, suggestedSet, type ExerciseHistory } from "@/utils/progression";
import { loadDeviceFlag, loadProgressionSettings, loadWeightStep, saveDeviceFlag } from "@/utils/progressionStore";
import { weightJump } from "@/utils/machineRatio";
import { estimate1RM } from "@/utils/strengthMetrics";
import { formatNumber } from "@/utils/numberFormat";
import { WorkoutItemHeader } from "./WorkoutItemHeader";
import { ExerciseInsights } from "./ExerciseInsights";
import { ExerciseNotes } from "./ExerciseNotes";
import { ExerciseSwapModal } from "./ExerciseSwapModal";
import { statsForDefaults, type ItemMachineView } from "./machineContext";
import { MachineHint } from "./MachineHint";
import { MachineSheet } from "./MachineSheet";
import { WeightJumpSheet } from "./WeightJumpSheet";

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
  /** Machine-type exercises only (#304): chip, "Zmień maszynę", weight hint and the "Zmieniłeś maszynę?" question. */
  machine?: ItemMachineView;
  /** Today's body weight from the log, null when unknown (bodyweight exercises, ADR 039). */
  bodyKgToday?: number | null;
  /** Receives `clientKey(item)`, which survives the temp-to-server id swap. */
  onToggleExpand: (key: string) => void;
  onUpdateSet: (setId: string, data: { weight?: number; repetitions?: number }) => void;
  onDeleteSet: (itemId: string, setId: string) => void;
  onAddSet: (itemId: string, data: { weight: number; repetitions: number; setNumber: number }) => void;
  /** The bin button, or the card swiped right (ADR 015); "Cofnij" follows (ADR 023). */
  onDeleteExercise: (itemId: string) => void;
  onUpdateExerciseNotes: (itemId: string, notes: string) => Promise<void>;
}

/** A new set scrolls into view only when it arrives this soon after the tap that added it. */
const REVEAL_WINDOW_MS = 3000;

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
    machine,
    bodyKgToday = null,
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

    // Device flags per item; clientKey survives the temp-to-server id swap.
    const flagKey = (name: string) => `${name}:${clientKey(item)}`;
    const [isMachineOpen, setIsMachineOpen] = useState(false);
    const [isJumpOpen, setIsJumpOpen] = useState(false);
    const [hintOff, setHintOff] = useState(() => loadDeviceFlag(flagKey("machineHintOff")));
    const loggedSets = item.sets.map((s) => ({ weight: Number(s.weight), reps: s.repetitions }));
    // After a newly saved set far from the last session on this machine: ask once per item whether the machine changed.
    // A set counts as new only by an id never seen here: an undone delete brings back a known set.
    const setKeys = item.sets.map(clientKey);
    const seenSets = useRef(new Set(setKeys));
    const listRef = useRef<HTMLDivElement>(null);
    // Set by a tap that adds a set; a set arriving any other way (sync, undo) does not scroll (#345).
    const revealAt = useRef(0);
    useEffect(() => {
      const newKey = setKeys.find((k) => !seenSets.current.has(k));
      const added = newKey !== undefined;
      setKeys.forEach((k) => seenSets.current.add(k));
      if (added && Date.now() - revealAt.current < REVEAL_WINDOW_MS) {
        revealAt.current = 0;
        // "nearest": no scroll when the row is visible; the scroll padding of <main> keeps it above the bottom bar.
        Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-set-key]") ?? [])
          .find((row) => row.dataset.setKey === newKey)
          ?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      }
      if (!added || !canEdit || !machine || loadDeviceFlag(flagKey("machineAsked"))) return;
      if (weightJump(loggedSets, machine.lastBest)) {
        saveDeviceFlag(flagKey("machineAsked"));
        setIsJumpOpen(true);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [setKeys.join()]);

    const nextSetNumber = Math.max(0, ...item.sets.map((s) => s.setNumber)) + 1;
    const matchingPreviousForDraft = previousSets?.find((ps) => ps.setNumber === nextSetNumber);

    // On a machine without own previous sets the all-machine stats would pre-fill another machine's weight (#304).
    const defaultStats = statsForDefaults(stats, previousSets, machine);
    // "Jak ostatnio": the last set of this exercise here; else the same-numbered set of the previous session; else the stats.
    const lastValues = (): DraftValues => {
      const lastSet = item.sets[item.sets.length - 1];
      if (lastSet) return { weight: String(Math.max(Number(lastSet.weight), 0)), reps: String(lastSet.repetitions) };
      if (matchingPreviousForDraft) return { weight: matchingPreviousForDraft.weight, reps: String(matchingPreviousForDraft.repetitions) };
      return { weight: String(defaultStats?.lastWeight ?? 0), reps: String(defaultStats?.lastReps ?? 1) };
    };

    const [draftSet, setDraftSet] = useState<DraftValues | null>(item.sets.length === 0 && canEdit ? lastValues : null);
    const settings = loadProgressionSettings();
    const targetSets = exerciseTargetSets(item.exerciseId, settings).sets;
    const stored = isExpanded && canEdit ? settings : null;
    // The exercise's own rep range (#137) and set count (#304) replace the device-wide ones.
    const progression = stored && { ...stored, ...exerciseRepRange(item.exercise, stored.ranges), targetSets };
    // Bodyweight exercises count today's body weight when the switch is on (ADR 039).
    const bodyweight = item.exercise.equipment === "BODYWEIGHT";
    const bodyKg = bodyweight && progression?.useBodyWeight ? bodyKgToday : null;
    const advice = progression?.enabled ? progressionAdvice(history, progression, loadWeightStep(), bodyKg) : null;
    const adviceCopy = advice && adviceText(advice, history?.weeklySets ?? null);
    const suggestion = progression && advice && history ? suggestedSet(advice, history.sessions[0], nextSetNumber, progression) : null;

    // One tap saves the set (#167); without any known values the editor opens instead of saving 0 kg × 1.
    const addSetNow = (v: DraftValues) => {
      revealAt.current = Date.now();
      onAddSet(item.id, { weight: Number(v.weight), repetitions: Number(v.reps), setNumber: nextSetNumber });
    };
    const hasLastValues = item.sets.length > 0 || !!matchingPreviousForDraft || !!defaultStats;

    const noteToDisplay = item.previousNote ?? lastExerciseNote;
    // First logged set of a first session on a new machine: the reference for the next one (#332, display only).
    const firstSet = item.sets.length ? item.sets.reduce((a, b) => (b.setNumber < a.setNumber ? b : a)) : null;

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

    // The menu entry: the editor lives in the expanded body, so a collapsed card opens first (#334).
    const startEditingNote = () => {
      setEditNotesValue(item.notes ?? "");
      setIsEditingNotes(true);
      if (!isExpanded) onToggleExpand(clientKey(item));
    };

    const card = (
      <div
        className={`overflow-hidden gg-card gg-look-card gg-band transition-all${isExpanded ? " gg-card-active" : ""}`}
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
          // The standard machine is not worth a chip on every card (#332); the menu names the current machine.
          machineChip={machine?.showChip && (machine.gymMachineId || machine.usualRatio) ? `${machine.label}${machine.usualRatio ? " · jak zwykle" : ""}` : null}
          onOpenMachine={machine && canEdit ? () => setIsMachineOpen(true) : undefined}
          machineLabel={machine?.label}
          hasNote={!!displayedNotes}
          onEditNote={canEdit ? startEditingNote : undefined}
        />

        {isExpanded && (
          <div className="px-4 pb-4 pt-1 border-t" style={{ borderColor: "var(--gg-border)" }}>
            <ExerciseInsights stats={stats} lastSetsSummary={lastSetsSummary} lastFromStats={defaultStats === stats} adviceCopy={adviceCopy} />
            {machine?.hint && canEdit && item.sets.length === 0 && !hintOff && (
              <MachineHint
                itemId={item.id}
                view={{ ...machine, hint: machine.hint }}
                onFill={(weight) => setDraftSet({ ...(draftSet ?? lastValues()), weight: String(weight) })}
                onDismiss={() => {
                  saveDeviceFlag(flagKey("machineHintOff"));
                  setHintOff(true);
                }}
              />
            )}


            {/* Sets list */}
            {item.sets.length === 0 && !draftSet ? (
              <div className="text-center py-4 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
                Brak zapisanych serii.
                {chips && <div className="mt-3">{chips}</div>}
              </div>
            ) : (
              <div ref={listRef} className="flex flex-col gap-2 mb-3">
                {item.sets.map((set) => {
                  const row = canEdit ? (
                    <SetRowEditable
                      key={clientKey(set)}
                      set={set}
                      itemId={item.id}
                      onSave={onUpdateSet}
                      onDelete={onDeleteSet}
                      bodyweight={bodyweight}
                    />
                  ) : (
                    <div
                      key={clientKey(set)}
                      className="gg-set-row gg-look-row flex items-center gap-2 rounded-xl px-3 py-2.5"
                    >
                      <span className="gg-index text-[12px] num-tabular font-bold w-6 text-center shrink-0" style={{ color: "var(--gg-text-muted)" }}>
                        #{set.setNumber}
                      </span>
                      <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 num-tabular" style={{ color: "var(--gg-text)" }}>
                        <span className="gg-set-weight font-barlow font-extrabold text-[18px]">{formatNumber(set.weight)}</span>
                        <span className="gg-set-unit text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>kg</span>
                        <span className="text-[14px] px-0.5 font-bold opacity-40">×</span>
                        <span className="gg-set-reps font-barlow font-extrabold text-[18px]">{set.repetitions}</span>
                        <span className="gg-set-unit text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>powt.</span>
                      </div>
                    </div>
                  );
                  return set === firstSet && machine?.newSetup ? (
                    <div key={clientKey(set)} className="flex flex-col gap-1">
                      <span data-testid={`workout-item-start-point-${item.id}`} className="text-label font-semibold" style={{ color: "var(--gg-a2)" }}>
                        Punkt wyjścia
                      </span>
                      {row}
                    </div>
                  ) : row;
                })}

                {chips}
                {draftSet && canEdit && (
                  <SetEditor
                    key={`${draftSet.weight}|${draftSet.reps}`}
                    setNumber={nextSetNumber}
                    defaultWeight={draftSet.weight}
                    defaultReps={draftSet.reps}
                    bodyweight={bodyweight}
                    onConfirm={(w, r) => {
                      revealAt.current = Date.now();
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
              <div className="mt-1">
                <button
                  onClick={() => {
                    if (draftSet) return;
                    if (hasLastValues) addSetNow(lastValues());
                    else setDraftSet(lastValues());
                  }}
                  disabled={!!draftSet}
                  className="gg-btn-secondary w-full py-2.5 rounded-xl text-[13px] font-bold cursor-pointer transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    background: "var(--gg-surface2)",
                    border: "1px solid var(--gg-border-med)",
                    color: "var(--gg-a2)",
                  }}
                >
                  + Dodaj serię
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
        {machine && (
          <>
            <MachineSheet isOpen={isMachineOpen} onClose={() => setIsMachineOpen(false)} itemId={item.id} view={machine} />
            <WeightJumpSheet
              isOpen={isJumpOpen}
              onClose={() => setIsJumpOpen(false)}
              itemId={item.id}
              view={machine}
              currentValue={Math.max(0, ...loggedSets.map((s) => estimate1RM(s.weight, s.reps)))}
            />
          </>
        )}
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
    if (prevProps.machine !== nextProps.machine) return false;
    if (prevProps.bodyKgToday !== nextProps.bodyKgToday) return false;
    if (pi.exercise.equipment !== ni.exercise.equipment) return false;
    if (prevProps.onSwap !== nextProps.onSwap) return false;
    const swapIds = (p: WorkoutItemCardProps) => (p.swapOptions ?? []).map((o) => `${o.id}:${o.name}`).join("|");
    if (swapIds(prevProps) !== swapIds(nextProps)) return false;
    return true;
  },
);
