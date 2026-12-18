import { memo, useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { draftDefaults, type DraftValues } from "@/domain/draftSet";
import { adviceText, exerciseRepRange, exerciseTargetSets, progressionAdvice, suggestedSet, type ExerciseHistory } from "@/domain/progression";
import { weightJump } from "@/domain/machineRatio";
import { estimate1RM } from "@/domain/strengthMetrics";
import { loadDeviceFlag, loadProgressionSettings, loadWeightStep, saveDeviceFlag } from "@/features/settings/progressionStore";
import { SuggestionChips } from "./SuggestionChips";
import type { PreviousSetData } from "@/domain/previousSets";
import type { ExerciseStatsResult } from "@/domain/stats";
import type { WorkoutItem } from "@/domain/types";
import { cardShape, fonts, typeScale, useTheme } from "@/theme";
import { CardBand } from "@/ui";
import { SetEditor } from "./SetEditor";
import { HIT_SLOP_Y } from "@/ui/touch";
import { SwipeToDelete } from "./SwipeToDelete";
import { SetRow } from "./SetRow";
import { WorkoutItemHeader } from "./WorkoutItemHeader";
import { ExerciseInsights } from "./ExerciseInsights";
import { ExerciseNotes } from "./ExerciseNotes";
import { ExerciseSwapModal } from "./ExerciseSwapModal";
import { statsForDefaults, type ItemMachineView } from "./machineContext";
import { MachineHint } from "./MachineHint";
import { MachineSheet } from "./MachineSheet";
import { WeightJumpSheet } from "./WeightJumpSheet";


export interface ItemCardProps {
  item: WorkoutItem;
  number: number;
  /** DRAFT workout or COMPLETED in edit mode: sets, notes and the exercise can be changed. */
  canEdit: boolean;
  isExpanded: boolean;
  /** The exercise was just added: expanding it opens the pre-filled draft set (later expansions show "Brak zapisanych serii."). */
  autoDraft?: boolean;
  stats?: ExerciseStatsResult;
  lastSetsSummary?: string;
  previousSets?: PreviousSetData[];
  /** Earlier sessions for the progression assistant; only while the workout is in progress. */
  history?: ExerciseHistory;
  /** Today's logged body weight, null when the log is empty (ADR 039); used only for bodyweight exercises. */
  bodyKg?: number | null;
  onToggle: (itemId: string) => void;
  onAddSet: (itemId: string, data: { weight: number; repetitions: number }) => void;
  onUpdateSet: (setId: string, data: { weight?: number; repetitions?: number }) => void;
  onDeleteSet: (setId: string) => void;
  /** The bin button, or the card swiped right (ADR 015); "Cofnij" follows (ADR 023). */
  onDeleteItem: (itemId: string) => void;
  onUpdateNotes: (itemId: string, notes: string) => void;
  /** Other choices of the item's plan slot (#295); "Zamień" shows when there are any. */
  swapChoices?: Array<{ id: string; name: string }>;
  onSwap?: (itemId: string, exerciseId: string) => void;
  /** Machine-type exercises only (#304): chip, "Zmień maszynę", weight hint and the "Zmieniłeś maszynę?" question. */
  machine?: ItemMachineView;
  /** A set added by a tap: the screen scrolls its row above the bottom bar / number pad when it is covered (#345). */
  onRevealRow?: (row: ViewHandle) => void;
}

export type ViewHandle = ComponentRef<typeof View>;

/** A new set scrolls into view only when it arrives this soon after the tap that added it. */
const REVEAL_WINDOW_MS = 3000;


export const WorkoutItemCard = memo(function WorkoutItemCard({
  item,
  number,
  canEdit,
  isExpanded,
  autoDraft = false,
  stats,
  lastSetsSummary,
  previousSets,
  history,
  bodyKg = null,
  onToggle,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onDeleteItem,
  onUpdateNotes,
  swapChoices,
  onSwap,
  machine,
  onRevealRow,
}: ItemCardProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [draft, setDraft] = useState<DraftValues | null>(null);
  const [wasExpanded, setWasExpanded] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [notesValue, setNotesValue] = useState(item.notes ?? "");
  const [machineOpen, setMachineOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [hintOff, setHintOff] = useState(() => loadDeviceFlag(`machineHintOff:${item.id}`));
  const loggedSets = item.sets.map((s) => ({ weight: Number(s.weight), reps: s.repetitions }));
  // After a newly saved set far from the last session on this machine: ask once per item whether the machine changed.
  // A set counts as new only by an id never seen here: an undone delete brings back a known set.
  const setIds = item.sets.map((s) => s.id);
  const seenSets = useRef(new Set(setIds));
  // Set by a tap that adds a set; a set arriving any other way (sync, undo) does not scroll (#345).
  const revealAt = useRef(0);
  const lastRow = useRef<ViewHandle>(null);
  useEffect(() => {
    const added = setIds.some((id) => !seenSets.current.has(id));
    setIds.forEach((id) => seenSets.current.add(id));
    if (added && Date.now() - revealAt.current < REVEAL_WINDOW_MS) {
      revealAt.current = 0;
      if (lastRow.current) onRevealRow?.(lastRow.current);
    }
    if (!added || !canEdit || !machine || loadDeviceFlag(`machineAsked:${item.id}`)) return;
    if (weightJump(loggedSets, machine.lastBest)) {
      saveDeviceFlag(`machineAsked:${item.id}`);
      setJumpOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setIds.join()]);
  const nextSetNumber = Math.max(0, ...item.sets.map((s) => s.setNumber)) + 1;
  // First logged set of a first session on a new machine: the reference for the next one (#332, display only).
  const firstSet = item.sets.length ? item.sets.reduce((a, b) => (b.setNumber < a.setNumber ? b : a)) : null;
  // On a machine without own previous sets the all-machine stats would pre-fill another machine's weight.
  const defaultStats = statsForDefaults(stats, previousSets, machine);
  const defaults = () => draftDefaults({ sets: item.sets, previousSets, stats: defaultStats });
  const stored = isExpanded && canEdit ? loadProgressionSettings() : null;
  // The exercise's own rep range (#137) replaces the device-wide one; its planned sets (#304) cap the extra-set advice.
  const progression = stored && {
    ...stored,
    ...exerciseRepRange(item.exercise, stored.ranges),
    targetSets: exerciseTargetSets(item.exercise.id, stored).sets,
  };
  const bodyweight = item.exercise.equipment === "BODYWEIGHT";
  const adviceBodyKg = bodyweight && progression?.useBodyWeight ? bodyKg : null;
  const advice = progression?.enabled ? progressionAdvice(history, progression, loadWeightStep(), adviceBodyKg) : null;
  const adviceCopy = advice && adviceText(advice, history?.weeklySets ?? null);
  const suggestion = progression && advice && history ? suggestedSet(advice, history.sessions[0]!, nextSetNumber, progression) : null;

  // One tap saves the set (#167); without any known values the editor opens instead of saving 0 kg × 1.
  const addSetNow = (v: DraftValues) => {
    revealAt.current = Date.now();
    onAddSet(item.id, { weight: Number(v.weight), repetitions: Number(v.reps) });
  };
  const hasLastValues = item.sets.length > 0 || !!previousSets?.some((p) => p.setNumber === 1) || !!defaultStats;
  // With the editor open a chip fills it; otherwise it saves the set, and shows only when the assistant wants more.
  const chips =
    (draft || suggestion) && canEdit && previousSets?.length ? (
      <SuggestionChips last={defaults()} suggested={suggestion} current={draft} showSuggested={progression?.enabled === true} onPick={draft ? setDraft : addSetNow} />
    ) : null;

  // A freshly added exercise opens its pre-filled draft; collapsing discards it, re-expanding does not bring it back (PWA 1.7).
  if (isExpanded !== wasExpanded) {
    setWasExpanded(isExpanded);
    setDraft(isExpanded && autoDraft && canEdit && item.sets.length === 0 ? defaults() : null);
  }

  const saveNotes = () => {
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
  // The menu entry: the editor lives in the expanded body, so a collapsed card opens first (#334).
  const startEditingNote = () => {
    setNotesValue(item.notes ?? "");
    setEditingNotes(true);
    if (!isExpanded) onToggle(item.id);
  };

  const canSwap = !!swapChoices?.length && !!onSwap;
  const card = (
    <View
      style={[
        styles.card,
        cardShape(theme),
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
      testID={`item-card-${number}`}
    >
      <WorkoutItemHeader
        item={item}
        number={number}
        isExpanded={isExpanded}
        canEdit={canEdit}
        canSwap={canSwap}
        onToggle={() => onToggle(item.id)}
        onOpenSwap={() => setSwapOpen(true)}
        onDelete={() => onDeleteItem(item.id)}
        // The standard machine is not worth a chip on every card (#332); the menu names the current machine.
        machineChip={machine?.showChip && (machine.gymMachineId || machine.usualRatio) ? `${machine.label}${machine.usualRatio ? " · jak zwykle" : ""}` : null}
        onOpenMachine={machine && canEdit ? () => setMachineOpen(true) : undefined}
        machineLabel={machine?.label}
        hasNote={!!item.notes}
        onEditNote={canEdit ? startEditingNote : undefined}
      />
      <CardBand />

      {isExpanded ? (
        <View style={[styles.body, { borderTopColor: c.border }]}>
          <ExerciseInsights number={number} stats={stats} lastSetsSummary={lastSetsSummary} lastFromStats={defaultStats === stats} adviceCopy={adviceCopy} />
          {machine?.hint && canEdit && item.sets.length === 0 && !hintOff ? (
            <MachineHint
              number={number}
              itemId={item.id}
              view={{ ...machine, hint: machine.hint }}
              onFill={(weight) => setDraft({ ...(draft ?? defaults()), weight: String(weight) })}
              onDismiss={() => {
                saveDeviceFlag(`machineHintOff:${item.id}`);
                setHintOff(true);
              }}
            />
          ) : null}

          {item.sets.length === 0 && !draft ? (
            <View style={styles.sets}>
              <Text style={[styles.empty, { color: c.textMuted }]}>Brak zapisanych serii.</Text>
              {chips}
            </View>
          ) : (
            <View style={styles.sets}>
              {item.sets.map((s, i) => (
                // collapsable={false}: the wrapper must stay a native view to be measured.
                <View key={s.id} ref={i === item.sets.length - 1 ? lastRow : undefined} collapsable={false}>
                  {s === firstSet && machine?.newSetup ? (
                    <Text testID={`item-start-point-${number}`} style={[styles.startPoint, { color: c.a2 }]}>
                      Punkt wyjścia
                    </Text>
                  ) : null}
                  <SetRow
                    set={s}
                    canEdit={canEdit}
                    bodyweight={bodyweight}
                    onSave={onUpdateSet}
                    onDelete={onDeleteSet}
                  />
                </View>
              ))}
              {chips}
              {draft && canEdit ? (
                <SetEditor
                  key={`${draft.weight}|${draft.reps}`}
                  setNumber={nextSetNumber}
                  initialWeight={draft.weight}
                  initialReps={draft.reps}
                  testIDPrefix="draft"
                  bodyweight={bodyweight}
                  onCancel={() => setDraft(null)}
                  onConfirm={(weight, repetitions) => {
                    revealAt.current = Date.now();
                    onAddSet(item.id, { weight, repetitions });
                    setDraft(null);
                  }}
                />
              ) : null}
            </View>
          )}

          {canEdit ? (
            <View style={styles.actions}>
              <Pressable hitSlop={HIT_SLOP_Y}
                accessibilityRole="button"
                testID={`add-set-${number}`}
                disabled={draft !== null}
                onPress={() => (hasLastValues ? addSetNow(defaults()) : setDraft(defaults()))}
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
          <MachineSheet isOpen={machineOpen} onClose={() => setMachineOpen(false)} itemId={item.id} view={machine} />
          <WeightJumpSheet
            isOpen={jumpOpen}
            onClose={() => setJumpOpen(false)}
            itemId={item.id}
            view={machine}
            currentValue={Math.max(0, ...loggedSets.map((s) => estimate1RM(s.weight, s.reps)))}
          />
        </>
      ) : null}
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
  body: { borderTopWidth: 1, paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4 },
  empty: {
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: "center",
    paddingVertical: 16,
  },
  sets: { gap: 8, marginBottom: 12 },
  startPoint: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5, marginBottom: 4 },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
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
