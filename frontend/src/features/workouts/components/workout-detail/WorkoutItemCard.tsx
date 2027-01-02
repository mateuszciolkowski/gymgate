import { SwipeToDelete } from "./SwipeToDelete";
import { useState, useEffect, useRef, memo } from "react";
import { clientKey, type ExerciseStats, type WorkoutItem } from "@/types";
import { SetRowEditable, SetRowReadOnly } from "./SetRowEditable";
import { SetEditor } from "./SetEditor";
import { PlatesLine } from "./PlatesLine";
import { SetChoiceRow } from "./SetChoiceRow";
import { CoachNote } from "./CoachNote";
import { coachSetTip, suggestsSet, type CoachTip } from "@/utils/coachTip";
import { TimedNextSet } from "./TimedNextSet";
import { isTimedSet, repSets, setPlaces, timeText, RESERVE_STORAGE_KEY, USUAL_RESERVE, WARM_UP_STORAGE_KEY, workSets, type TimeResult } from "@/utils/timedSets";
import { ChainQuestion, SameQuestion } from "./MachineDialog";
import { editorValues, lastValues as lastKnownValues, setChoices, type ReadySetInput, type ReadyValues } from "@/utils/readySet";
import { newMachineTip, progressTip } from "@/utils/progressTip";
import { exerciseRepRange, exerciseTargetSets, progressionAdvice, suggestsFor, type ExerciseHistory } from "@/utils/progression";
import { doubts } from "@/utils/doubtfulSet";
import { isBarbell, PLATES_STORAGE_KEY } from "@/utils/plates";
import { loadDeviceFlag, loadDeviceValue, loadProgressionSettings, loadWeightTracking, loadWeightStep, saveDeviceFlag, saveDeviceValue } from "@/utils/progressionStore";
import { weightJump } from "@/utils/machineRatio";
import { estimate1RM } from "@/utils/strengthMetrics";
import { adviceStep, choicesInUnit, looksLikePounds, settableWeight, toKg, unitKey, weightText, type WeightUnit } from "@/utils/weightUnit";
import { saveWeightUnit, useWeightUnit } from "@/utils/weightUnitStore";
import { WorkoutItemHeader } from "./WorkoutItemHeader";
import { ExerciseNotes } from "./ExerciseNotes";
import { useOpenNote } from "./openNotes";
import { useSetMotion } from "./useSetMotion";
import { ExerciseHistoryModal } from "./ExerciseHistoryModal";
import { ExerciseSwapModal } from "./ExerciseSwapModal";
import { choiceName, asksSame, newMachineLine, setupUnitKey, statsForDefaults, type ItemMachineView } from "@/utils/machineSetups";
import { machineChip } from "./machineContext";
import { DefaultMachine } from "@/features/machines/DefaultMachine";
import { keepUnnamed } from "@/utils/gymMachines";
import { stationOf, type ReadyMachine } from "@/utils/myMachines";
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
  /** The frame of the open card; off when every card is open. */
  highlight?: boolean;
  /** One exercise at a time (ADR 109): the open one cannot be closed. */
  paged?: boolean;
  /** Closed exercises next to each other look like rows of one card (ADR 080). */
  joinedAbove?: boolean;
  joinedBelow?: boolean;
  stats?: ExerciseStats;
  lastSetsSummary?: string;
  lastExerciseNote?: string;
  previousSets?: PreviousSetData[];
  /** Measured in time by this person (#591, ADR 128): the next set is counted or typed as a time. */
  timed?: boolean;
  /** Timed sets of the last workout and the longest one ever. */
  previousTimes?: TimeResult[];
  bestTime?: TimeResult;
  /** The switch in the menu: time or repetitions from now on. */
  onSetTimed?: (exerciseId: string, timed: boolean) => void;
  /** Earlier sessions for the progression assistant; only while the workout is in progress. */
  history?: ExerciseHistory;
  /** What the coach asks for (ADR 177); only in a workout in progress. */
  coachTip?: CoachTip;
  /** Exercises of the same plan slot this one can be swapped to (#295). */
  swapOptions?: { id: string; name: string }[];
  /** "Zamień": replace the item with another exercise. */
  onSwap?: (itemId: string, exerciseId: string) => void;
  /** Machine-type exercises only (#304): chip, "Zmień maszynę", weight hint and the "To inna maszyna?" question. */
  machine?: ItemMachineView;
  /** The gym of the workout, the home one without it: the unit (kg or lb) is remembered per machine there (ADR 085). */
  gymId?: string | null;
  /** Today's body weight from the log, null when unknown (bodyweight exercises, ADR 039). */
  bodyKgToday?: number | null;
  /** Receives `clientKey(item)`, which survives the temp-to-server id swap. */
  onToggleExpand: (key: string) => void;
  onUpdateSet: (setId: string, data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null }) => void;
  onDeleteSet: (itemId: string, setId: string) => void;
  onAddSet: (itemId: string, data: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number; setNumber: number }) => void;
  /** The bin button, or the card swiped right (ADR 015); "Cofnij" follows (ADR 023). */
  onDeleteExercise: (itemId: string) => void;
  /** Deleting it skips it in the plan too (#653). */
  skips?: boolean;
  onUpdateExerciseNotes: (itemId: string, notes: string) => Promise<void>;
  /** "A1", "B2", … when the exercise is in a superset pair (#341). */
  supersetLabel?: string | null;
  /** Place of the set that is a record (`recordSetIndex`), in a workout in progress. */
  recordIndex?: number;
  /** A set just added completes the planned ones (with the assistant's extra set): the screen opens the next exercise (ADR 076). */
  onPlannedSetsDone?: (key: string) => void;
  /** "⇄ Połącz w superserię" in the menu: opens the choice dialog of the screen. */
  onOpenSuperset?: (itemId: string) => void;
  onUnlinkSuperset?: (itemId: string) => void;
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
    highlight = true,
    paged = false,
    stats: allStats,
    joinedAbove = false,
    joinedBelow = false,
    lastSetsSummary,
    lastExerciseNote,
    previousSets,
    timed = false,
    previousTimes,
    bestTime,
    onSetTimed,
    history,
    coachTip,
    swapOptions,
    onSwap,
    machine,
    gymId,
    bodyKgToday = null,
    onToggleExpand,
    onUpdateSet,
    onDeleteSet,
    onAddSet,
    onDeleteExercise,
    skips = false,
    onUpdateExerciseNotes,
    supersetLabel = null,
    recordIndex = -1,
    onOpenSuperset,
    onUnlinkSuperset,
    onPlannedSetsDone,
  }: WorkoutItemCardProps) {
    const [isEditingNotes, setIsEditingNotes] = useState(false);
    const [editNotesValue, setEditNotesValue] = useState(item.notes ?? "");
    const [displayedNotes, setDisplayedNotes] = useState(item.notes ?? "");
    // An exercise done only for time (ADR 128) has no weight and repetitions to repeat.
    const stats = allStats?.lastReps ? allStats : undefined;
    const canEdit = !isCompleted || isEditMode;
    const poundKey = unitKey(item.exerciseId, item.gymMachineId, gymId);
    const savedUnit = useWeightUnit(poundKey);
    // A finished workout is history: in kg, until it is edited.
    const unit = canEdit ? savedUnit : "kg";
    const changeUnit = (next: WeightUnit) => saveWeightUnit(poundKey, next);
    /** The unit of the machine this one is compared with. */
    const thereUnit = useWeightUnit(machine ? setupUnitKey(item.exerciseId, machine.chain?.same.gymMachineId ? `m:${machine.chain.same.gymMachineId}` : machine.reference) : poundKey);
    const [isSwapOpen, setIsSwapOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    // Only before the first set: once sets are logged the exercise was done (#295).
    const canSwap = !isCompleted && item.sets.length === 0 && !!onSwap && !!swapOptions?.length;

    // Device flags per item; clientKey survives the temp-to-server id swap.
    const flagKey = (name: string) => `${name}:${clientKey(item)}`;
    const [isMachineOpen, setIsMachineOpen] = useState(false);
    const [isJumpOpen, setIsJumpOpen] = useState(false);
    // Said quietly on the card, never in a window that opens by itself (ADR 169).
    const [jumped, setJumped] = useState(false);
    const [unsure, setUnsure] = useState<ReadyMachine[]>([]);
    // The set that opened the question, when its number looks like pounds typed as kg (ADR 085).
    const [poundSet, setPoundSet] = useState<string | null>(null);
    // One question about a new machine per item (ADR 155, 166): the answer is kept on this device.
    const [answered, setAnswered] = useState(() => !!loadDeviceValue(flagKey("machineDecision")) || loadDeviceFlag(flagKey("machineHintOff")));
    const counted = repSets(item.sets);
    const loggedSets = counted.map((s) => ({ weight: Number(s.weight), reps: s.repetitions }));
    const bestSoFar = Math.max(0, ...loggedSets.map((s) => estimate1RM(s.weight, s.reps)));
    // After a newly saved set far from the last session on this machine: ask once per item whether the machine changed.
    // A set counts as new only by an id never seen here: an undone delete brings back a known set.
    // A result far above the recent ones is asked about under its row (ADR 185); only a workout in progress has the history.
    const asked = canEdit && history ? doubts(counted, history.sessions, unit, !!machine) : [];
    const doubtOf = (set: (typeof item.sets)[number]) => asked[counted.findIndex((s) => s.id === set.id)] ?? null;
    const setKeys = item.sets.map(clientKey);
    const seenSets = useRef(new Set(setKeys));
    const listRef = useRef<HTMLDivElement>(null);
    // Set by a tap that adds a set; a set arriving any other way (sync, undo) does not scroll (#345).
    const revealAt = useRef(0);
    const beforeDelete = useSetMotion(listRef, setKeys, () => Date.now() - revealAt.current < REVEAL_WINDOW_MS);
    const deleteSet = (itemId: string, setId: string) => {
      beforeDelete();
      onDeleteSet(itemId, setId);
    };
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
      const set = item.sets.find((s) => clientKey(s) === newKey);
      if (set && !set.warmUp && !isTimedSet(set) && !doubtOf(set) && weightJump(loggedSets, machine.lastBest)) {
        saveDeviceFlag(flagKey("machineAsked"));
        const pounds = unit === "kg" && looksLikePounds(estimate1RM(Number(set.weight), set.repetitions), machine.lastBest);
        setPoundSet(pounds ? newKey : null);
        // Counted together so far: the sheet only sets them apart, with a toast.
        if (machine.usualRatio && !pounds) setIsJumpOpen(true);
        else setJumped(true);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [setKeys.join()]);

    const chosen = machine?.choices.find((c) => c.key === machine.setup);
    const machineName = machine && chosen ? choiceName(machine.choices, chosen) : machine?.label;
    const mayBe = canEdit && item.sets.length === 0 && !machineChip(machine) ? unsure : [];
    const ask = jumped
      ? { text: poundSet ? "Funty czy inna maszyna?" : "Inny ciężar niż ostatnio. Inna maszyna?", thumbs: [], onOpen: () => setIsJumpOpen(true) }
      : mayBe.length > 0
        ? { text: "Która to maszyna?", thumbs: mayBe.flatMap((m) => m.thumb ?? []).slice(0, 3), onOpen: () => setIsMachineOpen(true) }
        : null;
    // A set without an answer is an answer: the card does not mention it at this gym again.
    const ignored = unsure.length > 0 && item.sets.length > 0 && !machineChip(machine) ? machine?.gymId : null;
    useEffect(() => {
      if (ignored) keepUnnamed(ignored, stationOf(item.exercise));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ignored]);

    // The place on the list, not the stored number: a deleted middle set leaves a gap in the stored ones.
    const done = workSets(item.sets);
    const places = setPlaces(item.sets);
    const canWarmUp = loadDeviceFlag(WARM_UP_STORAGE_KEY);
    const nextSetNumber = done.length + 1;
    const reserveOn = loadDeviceFlag(RESERVE_STORAGE_KEY);
    const canRate = reserveOn && !isCompleted;
    const matchingPreviousForDraft = previousSets?.find((ps) => ps.setNumber === nextSetNumber);

    // On a machine without own previous sets the all-machine stats would pre-fill another machine's weight (#304).
    const defaultStats = statsForDefaults(stats, previousSets, machine);
    const settings = loadProgressionSettings();
    const targetSets = exerciseTargetSets(item.exerciseId, settings).sets;
    const stored = isExpanded && canEdit ? settings : null;
    // The exercise's own rep range (#137) and set count (#304) replace the device-wide ones.
    const progression = stored && { ...stored, ...exerciseRepRange(item.exercise, stored, history?.usualReps), targetSets };
    // Bodyweight exercises count today's body weight when both switches are on (ADR 039, 053); a weight means the log has one.
    const bodyweight = item.exercise.equipment === "BODYWEIGHT";
    const bodyKg = bodyweight && progression?.useBodyWeight && loadWeightTracking(true) ? bodyKgToday : null;
    // The coach's word comes before the assistant's (ADR 177).
    const coached = !timed && suggestsSet(coachTip);
    const advice = !coached && progression && suggestsFor(item.exerciseId, progression) ? progressionAdvice(history, progression, adviceStep(loadWeightStep(), unit), bodyKg) : null;

    const hint = machine?.hint && canEdit ? machine.hint : null;
    const readyInput: ReadySetInput = {
      sets: counted,
      nextSetNumber,
      previousSet: matchingPreviousForDraft ?? null,
      stats: defaultStats ?? null,
      advice,
      lastSession: history?.sessions[0] ?? null,
      progression,
      machine: hint ? { weight: hint.kind === "sure" ? hint.weight : hint.kind === "rough" ? hint.min : null, reps: stats?.lastReps ?? null } : null,
    };
    const before = readyInput.previousSet;
    const beforeText = before && (Number(before.weight) > 0 ? `${weightText(before.weight, unit)} × ${before.repetitions}` : `${before.repetitions} powt.`).replace(/ /g, "\u00a0");
    const choices = choicesInUnit(setChoices(readyInput), unit, loadWeightStep());
    // The extra set the assistant asks for (ADR 020) is one above the planned sets.
    const readyLimit = Math.max(targetSets, advice?.kind === "set" ? advice.sets : 0);
    const showChoices = canEdit && !timed && done.length < readyLimit;
    // On a machine new to the user the first sets say how heavy it is (#659).
    const correction = !coached && hint && progression && suggestsFor(item.exerciseId, progression) ? newMachineTip({ sets: counted, progression, limit: readyLimit, unit, stepKg: loadWeightStep() }) : null;
    const tip = coachSetTip(coached ? coachTip : undefined, choices.last, unit, loadWeightStep(), done.length === 0 ? (history?.sessions[0] ?? null) : null) ?? correction ?? (hint && done.length === 0 ? { line: newMachineLine(machine!, { here: unit, there: thereUnit }, loadWeightStep()), second: null } : progressTip({ advice, lastSession: history?.sessions[0] ?? null, progression, sets: counted, last: choices.last, suggested: choices.suggested, limit: readyLimit, unit, stepKg: loadWeightStep() }));
    const [draftSet, setDraftSet] = useState<ReadyValues | null>(null);
    // Only for the weights on the buttons, and only in kilograms: plates in pounds are a different set.
    const plateWeights = isExpanded && showChoices && unit === "kg" && isBarbell(item.exercise) && loadDeviceFlag(PLATES_STORAGE_KEY)
      ? [...new Set([choices.last, tip.second?.values].flatMap((v) => (v && Number(v.weight) > 0 ? [Number(v.weight)] : [])))]
      : [];
    const askChain = !!machine?.chain && !!hint && isExpanded && !timed && done.length === 0 && !answered;
    // Before the first set nobody knows how heavy a new machine is; after it the result says whether to ask at all (ADR 166).
    const askSame = !!machine && !!hint && !timed && done.length > 0 && !answered && asksSame(machine, bestSoFar);
    const newMachine = !!hint && done.length === 0;
    const decide = (d: "usual" | "self") => {
      saveDeviceValue(flagKey("machineDecision"), d);
      setAnswered(true);
    };

    // One tap saves the set (#167); without any known values the editor opens instead of saving 0 kg × 1.
    const save = (set: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean }, limit: number) => {
      revealAt.current = Date.now();
      onAddSet(item.id, { ...set, ...(canRate && !timed && !set.warmUp && { repsInReserve: USUAL_RESERVE }), setNumber: nextSetNumber });
      if (!isCompleted && !set.warmUp && done.length + 1 === limit) onPlannedSetsDone?.(clientKey(item));
    };
    const addSetNow = (v: ReadyValues) => save({ weight: Number(v.weight), repetitions: Number(v.reps) }, readyLimit);

    const noteToDisplay = item.previousNote ?? lastExerciseNote;
    // First logged set of a first session on a new machine: the reference for the next one (#332, display only).
    const firstSet = done.length ? done.reduce((a, b) => (b.setNumber < a.setNumber ? b : a)) : null;

    useEffect(() => {
      if (!isEditingNotes) setEditNotesValue(item.notes ?? "");
    }, [item.notes, isEditingNotes]);

    useEffect(() => {
      setDisplayedNotes(item.notes ?? "");
    }, [item.notes]);

    useEffect(() => {
      if (!isExpanded) setDraftSet(null);
    }, [isExpanded]);

    const noteClosed = useOpenNote(isEditingNotes, editNotesValue, item.notes ?? "", (notes) => onUpdateExerciseNotes(item.id, notes));
    const handleSaveExerciseNotes = async () => {
      noteClosed();
      const notes = editNotesValue.trim();
      setDisplayedNotes(notes);
      setIsEditingNotes(false);
      await onUpdateExerciseNotes(item.id, notes);
    };

    const startEditingNote = () => {
      setEditNotesValue(item.notes ?? "");
      setIsEditingNotes(true);
    };

    const inPounds = unit === "lb" && previousSets?.length ? previousSets.map((s) => `${weightText(s.weight, unit)} × ${s.repetitions}`).join(", ") : undefined;
    const last = inPounds ?? lastSetsSummary ?? (stats && defaultStats === stats ? `${weightText(stats.lastWeight, unit)} × ${stats.lastReps}` : undefined);
    const menuInfo = timed
      ? { last: previousTimes?.map((t) => timeText(t, unit)).join(", "), record: bestTime && timeText(bestTime, unit) }
      : { last, record: stats ? `${weightText(stats.maxWeight, unit)} × ${stats.maxWeightReps}` : undefined };

    const card = (
      <div
        data-item-key={clientKey(item)}
        className={["overflow-hidden gg-card gg-look-card transition-all", isExpanded && highlight && "gg-card-active gg-item-open", joinedAbove ? "gg-joined-above" : "gg-band", joinedBelow && "gg-joined-below"].filter(Boolean).join(" ")}
      >
        <WorkoutItemHeader
          item={item}
          gymId={gymId}
          exerciseNumber={exerciseNumber}
          targetSets={targetSets}
          reps={!isCompleted && !timed ? progression : null}
          isExpanded={isExpanded}
          canEdit={!!canEdit}
          canSwap={canSwap}
          noteToDisplay={noteToDisplay}
          onToggle={paged && isExpanded ? undefined : () => onToggleExpand(clientKey(item))}
          onOpenSwap={() => setIsSwapOpen(true)}
          onDelete={() => onDeleteExercise(item.id)}
          skips={skips}
          onOpenHistory={canEdit && (allStats || bestTime) ? () => setIsHistoryOpen(true) : undefined}
          machineChip={machineChip(machine)}
          machineAsk={ask}
          onOpenMachine={machine && canEdit ? () => setIsMachineOpen(true) : undefined}
          machineLabel={machineName}
          hasNote={!!displayedNotes}
          onEditNote={canEdit ? startEditingNote : undefined}
          info={canEdit ? menuInfo : undefined}
          // In a workout in progress the pair has plain numbers, as on its tab (ADR 109).
          supersetLabel={paged ? null : supersetLabel}
          onTab={paged ? (supersetLabel ? "pair" : "alone") : undefined}
          timed={timed}
          onToggleTimed={canEdit && onSetTimed ? () => onSetTimed(item.exerciseId, !timed) : undefined}
          unit={unit}
          onOpenSuperset={canEdit && !supersetLabel && onOpenSuperset ? () => onOpenSuperset(item.id) : undefined}
          onUnlinkSuperset={canEdit && supersetLabel && onUnlinkSuperset ? () => onUnlinkSuperset(item.id) : undefined}
        />

        {isExpanded && (
          <div className="px-3.5 pb-4">
            {coachTip?.note && <CoachNote note={coachTip.note} />}
            {(item.sets.length > 0 || showChoices || draftSet || (timed && canEdit)) && (
              <div ref={listRef} className="gg-sets flex flex-col">
                {item.sets.map((set, i) => {
                  const row = canEdit ? (
                    <SetRowEditable
                      key={clientKey(set)}
                      set={set}
                      position={places[i]!}
                      canWarmUp={canWarmUp}
                      canRate={canRate || (reserveOn && set.repsInReserve != null)}
                      itemId={item.id}
                      onSave={onUpdateSet}
                      onDelete={deleteSet}
                      record={i === recordIndex && !doubtOf(set)}
                      doubt={doubtOf(set)}
                      bodyweight={bodyweight}
                      unit={unit}
                      onUnitChange={changeUnit}
                    />
                  ) : (
                    <SetRowReadOnly key={clientKey(set)} set={set} position={places[i]!} canRate={reserveOn} />
                  );
                  return set === firstSet && machine?.newSetup ? (
                    <div key={clientKey(set)} className="flex flex-col">
                      <span data-testid={`workout-item-start-point-${item.id}`} className="text-label font-semibold" style={{ color: "var(--gg-a2)" }}>
                        Punkt wyjścia
                      </span>
                      {row}
                    </div>
                  ) : row;
                })}

                {timed && canEdit && (
                  <TimedNextSet
                    item={item}
                    limit={targetSets}
                    previous={previousTimes}
                    canCount={!isCompleted}
                    bodyweight={bodyweight}
                    unit={unit}
                    onUnitChange={changeUnit}
                    onAdd={(weight, durationSeconds) => save({ weight, repetitions: 0, durationSeconds }, targetSets)}
                  />
                )}
                {askChain && <ChainQuestion itemId={item.id} chain={machine!.chain!} unit={thereUnit} onDecide={decide} />}
                {askSame && !draftSet && <SameQuestion itemId={item.id} place={machine!.referencePlace} gymMachineId={machine!.gymMachineId} onDecide={decide} />}
                {showChoices && !draftSet && !askChain && (
                  <SetChoiceRow
                    setNumber={nextSetNumber}
                    limit={readyLimit}
                    before={beforeText}
                    last={choices.last}
                    lastLabel={newMachine ? "Zacznij od" : undefined}
                    tip={tip}
                    onPick={addSetNow}
                    onOwn={() => setDraftSet(choices.last ?? editorValues(readyInput))}
                    unit={unit}
                  />
                )}
                {showChoices && !draftSet && !askChain && plateWeights.length > 0 && <PlatesLine exercise={item.exercise} weights={plateWeights} />}
                {draftSet && canEdit && !timed && (
                  <SetEditor
                    key={`${draftSet.weight}|${draftSet.reps}`}
                    setNumber={nextSetNumber}
                    defaultWeight={draftSet.weight}
                    defaultReps={draftSet.reps}
                    bodyweight={bodyweight}
                    unit={unit}
                    onUnitChange={changeUnit}
                    warmUp={canWarmUp ? false : undefined}
                    onConfirm={(w, r, warmUp) => {
                      save({ weight: w, repetitions: r, ...(warmUp && { warmUp }) }, readyLimit);
                      setDraftSet(null);
                    }}
                    onCancel={() => setDraftSet(null)}
                  />
                )}
              </div>
            )}

            {/* Bottom actions */}
            {canEdit && !showChoices && !timed && (
              <div className="mt-3">
                <button
                  onClick={() => {
                    if (draftSet) return;
                    // Past the planned sets a tap saves the last values as before; the editor opens when nothing is known.
                    const last = lastKnownValues(readyInput);
                    if (last) addSetNow({ ...last, weight: settableWeight(last.weight, unit, loadWeightStep()) });
                    else setDraftSet(editorValues(readyInput));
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
              onCancel={() => { noteClosed(); setEditNotesValue(item.notes ?? ""); setIsEditingNotes(false); }}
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
        {isHistoryOpen && <ExerciseHistoryModal exerciseId={item.exerciseId} name={item.exercise.name} onClose={() => setIsHistoryOpen(false)} />}
        {machine && (
          <>
            {isExpanded && !isCompleted && canEdit && machine.gymId && !machine.gymMachineId && !machineChip(machine) && <DefaultMachine gymId={machine.gymId} exercise={item.exercise} onUnsure={setUnsure} />}
            <MachineSheet isOpen={isMachineOpen} onClose={() => setIsMachineOpen(false)} itemId={item.id} view={machine} exercise={item.exercise} />
            <WeightJumpSheet
              isOpen={isJumpOpen}
              onClose={() => {
                setIsJumpOpen(false);
                setJumped(false);
              }}
              itemId={item.id}
              view={machine}
              exercise={item.exercise}
              currentValue={bestSoFar}
              onPounds={poundSet ? () => {
                changeUnit("lb");
                const set = item.sets.find((s) => clientKey(s) === poundSet);
                if (set) onUpdateSet(set.id, { weight: toKg(Number(set.weight), "lb") });
              } : undefined}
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
    if (prevProps.isExpanded !== nextProps.isExpanded || prevProps.paged !== nextProps.paged) return false;
    if (prevProps.joinedAbove !== nextProps.joinedAbove || prevProps.joinedBelow !== nextProps.joinedBelow) return false;
    const pi = prevProps.item;
    const ni = nextProps.item;
    // The handlers get these ids; a sync swaps the temporary ones for the server's.
    if (pi.id !== ni.id || pi.exerciseId !== ni.exerciseId) return false;
    if (pi.exercise.name !== ni.exercise.name) return false;
    if ((pi.notes ?? null) !== (ni.notes ?? null)) return false;
    if ((pi.previousNote ?? null) !== (ni.previousNote ?? null)) return false;
    if (pi.sets.length !== ni.sets.length) return false;
    for (let i = 0; i < pi.sets.length; i++) {
      const ps = pi.sets[i];
      const ns = ni.sets[i];
      if (ps.id !== ns.id || ps.setNumber !== ns.setNumber) return false;
      if (ps.weight !== ns.weight) return false;
      if (ps.repetitions !== ns.repetitions || ps.durationSeconds !== ns.durationSeconds || !!ps.warmUp !== !!ns.warmUp || (ps.repsInReserve ?? null) !== (ns.repsInReserve ?? null)) return false;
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
    if (prevProps.timed !== nextProps.timed || prevProps.previousTimes !== nextProps.previousTimes || prevProps.bestTime !== nextProps.bestTime) return false;
    if (prevProps.onSetTimed !== nextProps.onSetTimed) return false;
    if (prevProps.history !== nextProps.history || prevProps.coachTip !== nextProps.coachTip) return false;
    if (prevProps.machine !== nextProps.machine) return false;
    if (prevProps.skips !== nextProps.skips) return false;
    if (prevProps.gymId !== nextProps.gymId || pi.gymMachineId !== ni.gymMachineId) return false;
    if (prevProps.bodyKgToday !== nextProps.bodyKgToday) return false;
    if (pi.exercise.equipment !== ni.exercise.equipment) return false;
    if (prevProps.onSwap !== nextProps.onSwap) return false;
    if (prevProps.onPlannedSetsDone !== nextProps.onPlannedSetsDone) return false;
    const swapIds = (p: WorkoutItemCardProps) => (p.swapOptions ?? []).map((o) => `${o.id}:${o.name}`).join("|");
    if (swapIds(prevProps) !== swapIds(nextProps)) return false;
    return true;
  },
);
