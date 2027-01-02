import { Fragment, memo, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { editorValues, lastValues as lastKnownValues, setChoices, type ReadySetInput, type ReadyValues } from "@/domain/readySet";
import { exerciseRepRange, exerciseTargetSets, progressionAdvice, suggestsFor, type ExerciseHistory } from "@/domain/progression";
import { doubts } from "@/domain/doubtfulSet";
import { isBarbell, PLATES_STORAGE_KEY } from "@/domain/plates";
import { weightJump } from "@/domain/machineRatio";
import { estimate1RM } from "@/domain/strengthMetrics";
import { loadDeviceFlag, loadDeviceValue, loadProgressionSettings, loadWeightTracking, loadWeightStep, saveDeviceFlag, saveDeviceValue } from "@/features/settings/progressionStore";
import { saveWeightUnit, useWeightUnit } from "@/features/settings/weightUnitStore";
import { adviceStep, choicesInUnit, looksLikePounds, settableWeight, toKg, unitKey, weightText, type WeightUnit } from "@/domain/weightUnit";
import { PlatesLine } from "./PlatesLine";
import { SetChoiceRow } from "./SetChoiceRow";
import { CoachNote } from "./CoachNote";
import { coachSetTip, suggestsSet, type CoachTip } from "@/domain/coachTip";
import { TimedNextSet } from "./TimedNextSet";
import { isTimedSet, repSets, timeText, type TimeResult, setPlaces, RESERVE_STORAGE_KEY, USUAL_RESERVE, WARM_UP_STORAGE_KEY, workSets } from "@/domain/timedSets";
import { newMachineTip, progressTip } from "@/domain/progressTip";
import { ChainQuestion, SameQuestion } from "./MachineDialog";
import type { PreviousSetData } from "@/domain/previousSets";
import type { ExerciseStatsResult } from "@/domain/stats";
import type { WorkoutItem, WorkoutSet } from "@/domain/types";
import { cardShape, groupedRow, fonts, typeScale, useTheme } from "@/theme";
import { CardBand } from "@/ui";
import { SetEditor } from "./SetEditor";
import { HIT_SLOP_Y } from "@/ui/touch";
import { SwipeToDelete } from "./SwipeToDelete";
import { SetRow } from "./SetRow";
import { Enter } from "@/ui/motion";
import { useStill } from "@/ui/still";
import { WorkoutItemHeader } from "./WorkoutItemHeader";
import { ExerciseNotes } from "./ExerciseNotes";
import { useOpenNote } from "./openNotes";
import { ExerciseHistoryModal } from "./ExerciseHistoryModal";
import { ExerciseSwapModal } from "./ExerciseSwapModal";
import { choiceName, asksSame, newMachineLine, setupUnitKey, statsForDefaults, type ItemMachineView } from "@/domain/machineSetups";
import { stationOf, type ReadyMachine } from "@/domain/myMachines";
import { DefaultMachine, keepUnnamed } from "@/features/machines/DefaultMachine";
import { machineChip } from "./machineContext";
import { MachineSheet } from "./MachineSheet";
import { WeightJumpSheet } from "./WeightJumpSheet";


export interface ItemCardProps {
  item: WorkoutItem;
  number: number;
  /** DRAFT workout or COMPLETED in edit mode: sets, notes and the exercise can be changed. */
  canEdit: boolean;
  isExpanded: boolean;
  /** One exercise at a time (ADR 109): the open one cannot be closed. */
  paged?: boolean;
  /** Closed exercises next to each other look like rows of one card (ADR 080). */
  joinedAbove?: boolean;
  joinedBelow?: boolean;
  stats?: ExerciseStatsResult;
  lastSetsSummary?: string;
  previousSets?: PreviousSetData[];
  /** Timed sets of the last workout and the longest one ever (#591, ADR 128); used when `item.exercise.timed`. */
  previousTimes?: TimeResult[];
  bestTime?: TimeResult;
  /** The switch in the menu: time or repetitions from now on. */
  onSetTimed?: (exerciseId: string, timed: boolean) => void;
  /** Earlier sessions for the progression assistant; only while the workout is in progress. */
  history?: ExerciseHistory;
  /** What the coach asks for (ADR 177); only in a workout in progress. */
  coachTip?: CoachTip;
  /** Given only while the workout is in progress: the place of the set marked "Rekord" (#613). */
  recordOf?: (item: WorkoutItem) => number;
  /** Today's logged body weight, null when the log is empty (ADR 039); used only for bodyweight exercises. */
  bodyKg?: number | null;
  onToggle: (itemId: string) => void;
  onAddSet: (itemId: string, data: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number }) => void;
  onUpdateSet: (setId: string, data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null }) => void;
  onDeleteSet: (setId: string) => void;
  /** The bin button, or the card swiped right (ADR 015); "Cofnij" follows (ADR 023). */
  onDeleteItem: (itemId: string) => void;
  /** Deleting it skips it in the plan too (#653). */
  skips?: boolean;
  onUpdateNotes: (itemId: string, notes: string) => void;
  /** Other choices of the item's plan slot (#295); "Zamień" shows when there are any. */
  swapChoices?: Array<{ id: string; name: string }>;
  onSwap?: (itemId: string, exerciseId: string) => void;
  /** Machine-type exercises only (#304): chip, "Zmień maszynę", weight hint and the "To inna maszyna?" question. */
  machine?: ItemMachineView;
  /** The gym of the workout, the home one without it: the unit (kg or lb) is remembered per machine there (ADR 085). */
  gymId?: string | null;
  /** A set added by a tap: the screen scrolls its row above the bottom bar / number pad when it is covered (#345). */
  onRevealRow?: (row: ViewHandle) => void;
  /** The card just expanded: the screen scrolls to it when it opened by itself (ADR 076). */
  onExpanded?: (itemId: string, card: ViewHandle) => void;
  /** A set just added completes the planned ones (with the assistant's extra set): the screen opens the next exercise (ADR 076). */
  onPlannedSetsDone?: (itemId: string) => void;
  /** "A1"/"A2" of the item's superset pair (#341), null or missing outside a pair. */
  supersetLabel?: string | null;
  /** Menu: "⇄ Połącz w superserię" (opens the pair dialog); given only for an item outside a pair. */
  onLinkSuperset?: (itemId: string) => void;
  /** Menu: "Rozłącz superserię"; given only for an item in a pair. */
  onUnlink?: (itemId: string) => void;
}

export type ViewHandle = ComponentRef<typeof View>;

/** Height of a saved set's row (its content never grows past the minimum height). */
const SET_ROW_HEIGHT = 49;

/** What just happened to the list of sets, so its rows can move (#613). `n` tells one change from the next. */
interface ListChange {
  n: number;
  ids: string[];
  /** Ids ever seen here: one that returns was brought back by "Cofnij". */
  ever: string[];
  came: { id: string; at: number; back: boolean } | null;
  /** Deleted in the editor: its row slides out while the ones under it close the gap. */
  gone: { set: WorkoutSet; at: number } | null;
}

/** A new set scrolls into view only when it arrives this soon after the tap that added it. */
const REVEAL_WINDOW_MS = 3000;


export const WorkoutItemCard = memo(function WorkoutItemCard({
  item,
  number,
  canEdit,
  isExpanded,
  paged = false,
  joinedAbove = false,
  joinedBelow = false,
  stats: allStats,
  lastSetsSummary,
  previousSets,
  previousTimes,
  bestTime,
  onSetTimed,
  history,
  coachTip,
  recordOf,
  bodyKg = null,
  onToggle,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onDeleteItem,
  skips = false,
  onUpdateNotes,
  swapChoices,
  onSwap,
  machine,
  gymId,
  onRevealRow,
  onExpanded,
  onPlannedSetsDone,
  supersetLabel,
  onLinkSuperset,
  onUnlink,
}: ItemCardProps) {
  // An exercise done only for time (ADR 128) has no weight and repetitions to repeat.
  const stats = allStats?.lastReps ? allStats : undefined;
  const timed = !!item.exercise.timed;
  const { theme } = useTheme();
  const c = theme.colors;
  const poundKey = unitKey(item.exerciseId, item.gymMachineId, gymId);
  const savedUnit = useWeightUnit(poundKey);
  // A finished workout is history: in kg, until it is edited.
  const unit = canEdit ? savedUnit : "kg";
  const changeUnit = (next: WeightUnit) => saveWeightUnit(poundKey, next);
  /** The unit of the machine this one is compared with. */
  const thereUnit = useWeightUnit(machine ? setupUnitKey(item.exerciseId, machine.chain?.same.gymMachineId ? `m:${machine.chain.same.gymMachineId}` : machine.reference) : poundKey);
  const [draft, setDraft] = useState<ReadyValues | null>(null);
  const [wasExpanded, setWasExpanded] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [notesValue, setNotesValue] = useState(item.notes ?? "");
  const [machineOpen, setMachineOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  // Said quietly on the card, never in a window that opens by itself (ADR 169).
  const [jumped, setJumped] = useState(false);
  const [unsure, setUnsure] = useState<ReadyMachine[]>([]);
  // The set that opened the question, when its number looks like pounds typed as kg (ADR 085).
  const [poundSet, setPoundSet] = useState<string | null>(null);
  // One question about a new machine per item (ADR 155, 166): the answer is kept on this device.
  const [answered, setAnswered] = useState(() => !!loadDeviceValue(`machineDecision:${item.id}`) || loadDeviceFlag(`machineHintOff:${item.id}`));
  const counted = repSets(item.sets);
  const loggedSets = counted.map((s) => ({ weight: Number(s.weight), reps: s.repetitions }));
  const bestSoFar = Math.max(0, ...loggedSets.map((s) => estimate1RM(s.weight, s.reps)));
  // After a newly saved set far from the last session on this machine: ask once per item whether the machine changed.
  // A set counts as new only by an id never seen here: an undone delete brings back a known set.
  // A result far above the recent ones is asked about under its row (ADR 185); only a workout in progress has the history.
  const asked = canEdit && history ? doubts(counted, history.sessions, unit, !!machine) : [];
  const doubtOf = (set: (typeof item.sets)[number]) => asked[counted.findIndex((s) => s.id === set.id)] ?? null;
  const setIds = item.sets.map((s) => s.id);
  const seenSets = useRef(new Set(setIds));
  // Set by a tap that adds a set; a set arriving any other way (sync, undo) does not scroll (#345).
  const revealAt = useRef(0);
  const lastRow = useRef<ViewHandle>(null);
  useEffect(() => {
    const newId = setIds.find((id) => !seenSets.current.has(id));
    const added = newId !== undefined;
    setIds.forEach((id) => seenSets.current.add(id));
    if (added && Date.now() - revealAt.current < REVEAL_WINDOW_MS) {
      revealAt.current = 0;
      if (lastRow.current) onRevealRow?.(lastRow.current);
    }
    if (!added || !canEdit || !machine || loadDeviceFlag(`machineAsked:${item.id}`)) return;
    const set = item.sets.find((s) => s.id === newId);
    if (set && !set.warmUp && !isTimedSet(set) && !doubtOf(set) && weightJump(loggedSets, machine.lastBest)) {
      saveDeviceFlag(`machineAsked:${item.id}`);
      const pounds = unit === "kg" && looksLikePounds(estimate1RM(Number(set.weight), set.repetitions), machine.lastBest);
      setPoundSet(pounds ? newId : null);
      // Counted together so far: the sheet only sets them apart, with a toast.
      if (machine.usualRatio && !pounds) setJumpOpen(true);
      else setJumped(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setIds.join()]);
  const [list, setList] = useState<ListChange>({ n: 0, ids: setIds, ever: setIds, came: null, gone: null });
  if (list.ids.join() !== setIds.join()) {
    const at = setIds.findIndex((id) => !list.ids.includes(id));
    setList({
      n: list.n + 1,
      ids: setIds,
      ever: [...new Set([...list.ever, ...setIds])],
      // Out of sight nothing moves, so opening the exercise later shows it at rest.
      came: at >= 0 && isExpanded ? { id: setIds[at]!, at, back: list.ever.includes(setIds[at]!) } : null,
      gone: list.gone && !setIds.includes(list.gone.set.id) && at < 0 ? list.gone : null,
    });
  }
  const reduced = useStill();
  const removed = list.gone && !setIds.includes(list.gone.set.id) ? list.gone : null;
  const recordAt = useMemo(() => (recordOf && isExpanded ? recordOf(item) : -1), [recordOf, isExpanded, item]);
  const root = useRef<ViewHandle>(null);
  useEffect(() => {
    if (isExpanded && root.current) onExpanded?.(item.id, root.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExpanded]);
  const chosen = machine?.choices.find((c) => c.key === machine.setup);
  const machineName = machine && chosen ? choiceName(machine.choices, chosen) : machine?.label;
  const mayBe = canEdit && item.sets.length === 0 && !machineChip(machine) ? unsure : [];
  const ask = jumped
    ? { text: poundSet ? "Funty czy inna maszyna?" : "Inny ciężar niż ostatnio. Inna maszyna?", thumbs: [], onOpen: () => setJumpOpen(true) }
    : mayBe.length > 0
      ? { text: "Która to maszyna?", thumbs: mayBe.flatMap((m) => m.thumb ?? []).slice(0, 3), onOpen: () => setMachineOpen(true) }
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
  // Only a workout in progress has the callback.
  const reserveOn = loadDeviceFlag(RESERVE_STORAGE_KEY);
  const canRate = reserveOn && !!onPlannedSetsDone;
  // First logged set of a first session on a new machine: the reference for the next one (#332, display only).
  const firstSet = done.length ? done.reduce((a, b) => (b.setNumber < a.setNumber ? b : a)) : null;
  // On a machine without own previous sets the all-machine stats would pre-fill another machine's weight.
  const defaultStats = statsForDefaults(stats, previousSets, machine);
  const stored = isExpanded && canEdit ? loadProgressionSettings() : null;
  // The exercise's own rep range (#137) replaces the device-wide one; its planned sets (#304) cap the extra-set advice.
  const progression = stored && {
    ...stored,
    ...exerciseRepRange(item.exercise, stored, history?.usualReps),
    targetSets: exerciseTargetSets(item.exercise.id, stored).sets,
  };
  // Bodyweight exercises count the body weight when both switches are on (ADR 039, 053); a weight means the log has one.
  const bodyweight = item.exercise.equipment === "BODYWEIGHT";
  const adviceBodyKg = bodyweight && progression?.useBodyWeight && loadWeightTracking(true) ? bodyKg : null;
  // The coach's word comes before the assistant's (ADR 177).
  const coached = !timed && suggestsSet(coachTip);
  const advice = !coached && progression && suggestsFor(item.exercise.id, progression) ? progressionAdvice(history, progression, adviceStep(loadWeightStep(), unit), adviceBodyKg) : null;

  const hint = machine?.hint && canEdit ? machine.hint : null;
  const readyInput: ReadySetInput = {
    sets: counted,
    nextSetNumber,
    previousSet: previousSets?.find((p) => p.setNumber === nextSetNumber) ?? null,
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
  const targetSets = exerciseTargetSets(item.exercise.id, loadProgressionSettings()).sets;
  const readyLimit = Math.max(targetSets, advice?.kind === "set" ? advice.sets : 0);
  const showChoices = canEdit && !timed && done.length < readyLimit;
  // On a machine new to the user the first sets say how heavy it is (#659).
  const correction = !coached && hint && progression && suggestsFor(item.exercise.id, progression) ? newMachineTip({ sets: counted, progression, limit: readyLimit, unit, stepKg: loadWeightStep() }) : null;
  const tip = coachSetTip(coached ? coachTip : undefined, choices.last, unit, loadWeightStep(), done.length === 0 ? (history?.sessions[0] ?? null) : null) ?? correction ?? (hint && done.length === 0 ? { line: newMachineLine(machine!, { here: unit, there: thereUnit }, loadWeightStep()), second: null } : progressTip({ advice, lastSession: history?.sessions[0] ?? null, progression, sets: counted, last: choices.last, suggested: choices.suggested, limit: readyLimit, unit, stepKg: loadWeightStep() }));
  const askChain = !!machine?.chain && !!hint && isExpanded && !timed && done.length === 0 && !answered;
  // Before the first set nobody knows how heavy a new machine is; after it the result says whether to ask at all (ADR 166).
  const askSame = !!machine && !!hint && !timed && done.length > 0 && !answered && asksSame(machine, bestSoFar);
  const newMachine = !!hint && done.length === 0;
  const decide = (d: "usual" | "self") => {
    saveDeviceValue(`machineDecision:${item.id}`, d);
    setAnswered(true);
  };
  const inPounds = unit === "lb" && previousSets?.length ? previousSets.map((s) => `${weightText(s.weight, unit)} × ${s.repetitions}`).join(", ") : undefined;
  const lastText = inPounds ?? lastSetsSummary ?? (stats && defaultStats === stats ? `${weightText(stats.lastWeight, unit)} × ${stats.lastReps}` : undefined);
  const menuInfo = timed
    ? { last: previousTimes?.map((t) => timeText(t, unit)).join(", "), record: bestTime && timeText(bestTime, unit) }
    : { last: lastText, record: stats ? `${weightText(stats.maxWeight, unit)} × ${stats.maxWeightReps}` : undefined };

  // One tap saves the set (#167).
  const save = (set: { weight: number; repetitions: number; durationSeconds?: number; warmUp?: boolean }, limit: number) => {
    revealAt.current = Date.now();
    onAddSet(item.id, { ...set, ...(canRate && !timed && !set.warmUp && { repsInReserve: USUAL_RESERVE }) });
    if (!set.warmUp && done.length + 1 === limit) onPlannedSetsDone?.(item.id);
  };
  // Only for the weights on the buttons, and only in kilograms: plates in pounds are a different set.
  const plateWeights = isExpanded && showChoices && unit === "kg" && isBarbell(item.exercise) && loadDeviceFlag(PLATES_STORAGE_KEY)
    ? [...new Set([choices.last, tip.second?.values].flatMap((v) => (v && Number(v.weight) > 0 ? [Number(v.weight)] : [])))]
    : [];
  const addSetNow = (v: ReadyValues) => save({ weight: Number(v.weight), repetitions: Number(v.reps) }, readyLimit);

  // Collapsing discards an open editor.
  if (isExpanded !== wasExpanded) {
    setWasExpanded(isExpanded);
    setList((l) => ({ ...l, came: null, gone: null }));
    setDraft(null);
  }

  const noteClosed = useOpenNote(editingNotes, notesValue, item.notes ?? "", (notes) => onUpdateNotes(item.id, notes));
  const saveNotes = () => {
    noteClosed();
    const notes = notesValue.trim();
    setNotesValue(notes);
    setEditingNotes(false);
    Keyboard.dismiss();
    onUpdateNotes(item.id, notes);
  };
  const toggleNotes = () => {
    if (!editingNotes) setNotesValue(item.notes ?? "");
    setEditingNotes((v) => !v);
  };
  const startEditingNote = () => {
    setNotesValue(item.notes ?? "");
    setEditingNotes(true);
  };

  /** How a row moves after the last change: a new one rises, one brought back slides in, the others make room or close the gap. */
  const rowMotion = (id: string, i: number) => {
    const { came } = list;
    if (came?.id === id) return came.back ? { from: { x: 200 }, ms: 240, fade: 160 } : { from: { y: 14 }, ms: 220, fade: 160 };
    if (came?.back && i > came.at) return { from: { y: -SET_ROW_HEIGHT }, ms: 240, fade: 0 };
    if (removed && i >= removed.at) return { from: { y: SET_ROW_HEIGHT }, ms: 260, fade: 0, delay: 50 };
    return { from: {}, ms: 0, fade: 0 };
  };
  const leavingRow = removed && !reduced ? (
    <View key={`gone-${removed.set.id}`} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.gone}>
      <Enter leave from={{ x: 200 }} ms={200} fade={200} style={styles.goneRow}>
        <SetRow set={removed.set} position={places[removed.at] ?? nextSetNumber} canEdit={false} canRate={reserveOn} unit={unit} onSave={onUpdateSet} onDelete={onDeleteSet} />
      </Enter>
    </View>
  ) : null;

  const canSwap = !!swapChoices?.length && !!onSwap;
  const card = (
    <View
      ref={root}
      collapsable={false}
      style={[
        styles.card,
        joinedAbove || joinedBelow ? groupedRow(theme, !joinedAbove, !joinedBelow) : cardShape(theme),
        { backgroundColor: c.surface, borderColor: c.border },
        isExpanded && { borderColor: c.a1, borderWidth: Math.max(theme.cardBorderWidth, 1.5) },
      ]}
      testID={`item-card-${number}`}
    >
      <WorkoutItemHeader
        item={item}
        gymId={gymId}
        number={number}
        reps={onPlannedSetsDone && !timed ? progression : null}
        isExpanded={isExpanded}
        canEdit={canEdit}
        canSwap={canSwap}
        onToggle={paged && isExpanded ? undefined : () => onToggle(item.id)}
        onOpenSwap={() => setSwapOpen(true)}
        onDelete={() => onDeleteItem(item.id)}
        skips={skips}
        onOpenHistory={canEdit && (stats || bestTime) ? () => setHistoryOpen(true) : undefined}
        machineChip={machineChip(machine)}
        machineAsk={ask}
        onOpenMachine={machine && canEdit ? () => setMachineOpen(true) : undefined}
        machineLabel={machineName}
        hasNote={!!item.notes}
        onEditNote={canEdit ? startEditingNote : undefined}
        info={canEdit ? menuInfo : undefined}
        // In a workout in progress the pair has plain numbers, as on its tab (ADR 109).
        supersetLabel={paged ? null : supersetLabel}
        onTab={paged ? (supersetLabel ? "pair" : "alone") : undefined}
        timed={timed}
        onToggleTimed={canEdit && onSetTimed ? () => onSetTimed(item.exerciseId, !timed) : undefined}
        unit={unit}
        onLinkSuperset={onLinkSuperset ? () => onLinkSuperset(item.id) : undefined}
        onUnlink={onUnlink ? () => onUnlink(item.id) : undefined}
      />
      {joinedAbove ? null : <CardBand />}

      {isExpanded ? (
        <View style={styles.body}>
          {coachTip?.note ? <CoachNote note={coachTip.note} /> : null}
          {item.sets.length > 0 || showChoices || draft || (timed && canEdit) ? (
            <View>
              {leavingRow && removed?.at === 0 ? leavingRow : null}
              {item.sets.map((s, i) => (
                // collapsable={false}: the wrapper must stay a native view to be measured.
                <Fragment key={s.id}>
                <View ref={i === item.sets.length - 1 ? lastRow : undefined} collapsable={false}>
                  <Enter {...rowMotion(s.id, i)} play={list.came?.id === s.id} replay={list.n}>
                  {s === firstSet && machine?.newSetup ? (
                    <Text testID={`item-start-point-${number}`} style={[styles.startPoint, { color: c.a2 }]}>
                      Punkt wyjścia
                    </Text>
                  ) : null}
                  <SetRow
                    set={s}
                    position={places[i]!}
                    canWarmUp={canWarmUp}
                    canRate={canRate || (reserveOn && s.repsInReserve != null)}
                    canEdit={canEdit}
                    bodyweight={bodyweight}
                    unit={unit}
                    onUnitChange={changeUnit}
                    onSave={onUpdateSet}
                    onDelete={(id, fromEditor) => {
                      if (fromEditor) setList((l) => ({ ...l, gone: { set: s, at: i } }));
                      onDeleteSet(id);
                    }}
                    fresh={list.came?.id === s.id && !list.came.back}
                    record={i === recordAt && !doubtOf(s)}
                    doubt={doubtOf(s)}
                  />
                  </Enter>
                </View>
                {leavingRow && removed?.at === i + 1 ? leavingRow : null}
                </Fragment>
              ))}
              {timed && canEdit ? (
                <TimedNextSet
                  item={item}
                  number={number}
                  limit={targetSets}
                  previous={previousTimes}
                  canCount={paged}
                  bodyweight={bodyweight}
                  unit={unit}
                  onUnitChange={changeUnit}
                  onAdd={(weight, durationSeconds) => save({ weight, repetitions: 0, durationSeconds }, targetSets)}
                />
              ) : null}
              {askChain ? <ChainQuestion number={number} itemId={item.id} chain={machine!.chain!} unit={thereUnit} onDecide={decide} /> : null}
              {askSame && !draft ? <SameQuestion number={number} itemId={item.id} place={machine!.referencePlace} gymMachineId={machine!.gymMachineId} onDecide={decide} /> : null}
              {showChoices && !draft && !askChain ? (
                <SetChoiceRow
                  setNumber={nextSetNumber}
                  limit={readyLimit}
                    before={beforeText}
                  last={choices.last}
                  lastLabel={newMachine ? "Zacznij od" : undefined}
                  tip={tip}
                  onPick={addSetNow}
                  onOwn={() => setDraft(choices.last ?? editorValues(readyInput))}
                  unit={unit}
                  ownTestID={`add-set-${number}`}
                />
              ) : null}
              {showChoices && !draft && !askChain && plateWeights.length > 0 ? <PlatesLine exercise={item.exercise} weights={plateWeights} /> : null}
              {draft && canEdit && !timed ? (
                <SetEditor
                  key={`${draft.weight}|${draft.reps}`}
                  setNumber={nextSetNumber}
                  initialWeight={draft.weight}
                  initialReps={draft.reps}
                  testIDPrefix="draft"
                  bodyweight={bodyweight}
                  unit={unit}
                  onUnitChange={changeUnit}
                  onCancel={() => setDraft(null)}
                  warmUp={canWarmUp ? false : undefined}
                  onConfirm={(weight, repetitions, warmUp) => {
                    save({ weight, repetitions, ...(warmUp && { warmUp }) }, readyLimit);
                    setDraft(null);
                  }}
                />
              ) : null}
            </View>
          ) : null}

          {canEdit && !showChoices && !timed ? (
            <View style={styles.actions}>
              <Pressable hitSlop={HIT_SLOP_Y}
                accessibilityRole="button"
                testID={`add-set-${number}`}
                disabled={draft !== null}
                onPress={() => {
                  // Past the planned sets a tap saves the last values as before; the editor opens when nothing is known.
                  const last = lastKnownValues(readyInput);
                  if (last) addSetNow({ ...last, weight: settableWeight(last.weight, unit, loadWeightStep()) });
                  else setDraft(editorValues(readyInput));
                }}
                style={[
                  styles.addSet,
                  {
                    backgroundColor: c.surface2,
                    borderColor: c.borderMed,
                    opacity: draft ? 0.4 : 1,
                  },
                ]}
              >
                <Text style={[styles.addSetText, { color: c.a2 }]}>+ Dodaj serię</Text>
              </Pressable>
            </View>
          ) : null}

          <ExerciseNotes
            number={number}
            notes={item.notes}
            canEdit={canEdit}
            editing={editingNotes}
            value={notesValue}
            onChangeValue={setNotesValue}
            onToggle={toggleNotes}
            onCancel={() => {
              noteClosed();
              Keyboard.dismiss();
              setNotesValue(item.notes ?? "");
              setEditingNotes(false);
            }}
            onSave={saveNotes}
          />
        </View>
      ) : null}
      {machine ? (
        <>
          {isExpanded && canEdit && machine.gymId && !machine.gymMachineId && !machineChip(machine) ? <DefaultMachine gymId={machine.gymId} exercise={item.exercise} onUnsure={setUnsure} /> : null}
          <MachineSheet isOpen={machineOpen} onClose={() => setMachineOpen(false)} itemId={item.id} view={machine} exercise={item.exercise} />
          <WeightJumpSheet
            isOpen={jumpOpen}
            onClose={() => {
              setJumpOpen(false);
              setJumped(false);
            }}
            itemId={item.id}
            view={machine}
            exercise={item.exercise}
            currentValue={bestSoFar}
            onPounds={
              poundSet
                ? () => {
                    changeUnit("lb");
                    const set = item.sets.find((s) => s.id === poundSet);
                    if (set) onUpdateSet(set.id, { weight: toKg(Number(set.weight), "lb") });
                  }
                : undefined
            }
          />
        </>
      ) : null}
      <ExerciseHistoryModal isOpen={historyOpen} exerciseId={item.exerciseId} name={item.exercise.name} onClose={() => setHistoryOpen(false)} />
      {canSwap ? (
        <ExerciseSwapModal
          isOpen={swapOpen}
          choices={swapChoices!}
          onClose={() => setSwapOpen(false)}
          onPick={(exerciseId) => onSwap!(item.id, exerciseId)}
        />
      ) : null}
    </View>
  );
  // A collapsed card swipes as a whole; an expanded one only lets its sets swipe (the wrapper stays, so the card keeps its state).
  return canEdit ? <SwipeToDelete disabled={isExpanded} onDelete={() => onDeleteItem(item.id)}>{card}</SwipeToDelete> : card;
});

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  body: { paddingHorizontal: 14, paddingBottom: 16 },
  // No height of its own: the row slides out over the ones closing the gap.
  gone: { height: 0, zIndex: 1 },
  goneRow: { position: "absolute", left: 0, right: 0, top: 0 },
  startPoint: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5, marginBottom: 4 },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  addSet: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  addSetText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
});
