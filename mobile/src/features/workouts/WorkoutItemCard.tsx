import { memo, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { draftDefaults, type DraftValues } from "@/domain/draftSet";
import { adviceText, exerciseRepRange, progressionAdvice, suggestedSet, type ExerciseHistory } from "@/domain/progression";
import { loadProgressionSettings, loadWeightStep } from "@/features/settings/progressionStore";
import { SuggestionChips } from "./SuggestionChips";
import { setsWord } from "@/domain/formatters";
import { MUSCLE_GROUPS } from "@/domain/muscleGroups";
import type { PreviousSetData } from "@/domain/previousSets";
import type { ExerciseStatsResult } from "@/domain/stats";
import type { WorkoutItem, WorkoutSet } from "@/domain/types";
import { fonts, typeScale, MAX_FONT_SCALE, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Button, Icon, Modal } from "@/ui";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { SetEditor } from "./SetEditor";
import { formatNumber } from "@/domain/numberFormat";
import { HIT_SLOP, HIT_SLOP_Y } from "@/ui/touch";
import { SwipeToDelete } from "./SwipeToDelete";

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
}

function SetRow({
  set,
  canEdit,
  onSave,
  onDelete,
}: {
  set: WorkoutSet;
  canEdit: boolean;
  onSave: ItemCardProps["onUpdateSet"];
  onDelete: (id: string) => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <SetEditor
        setNumber={set.setNumber}
        initialWeight={set.weight}
        initialReps={String(set.repetitions)}
        testIDPrefix={`set-${set.setNumber}`}
        onCancel={() => setEditing(false)}
        onConfirm={(weight, repetitions) => {
          // Only what changed; no write at all when nothing did (PWA).
          const patch = {
            ...(weight !== Number(set.weight) && { weight }),
            ...(repetitions !== set.repetitions && { repetitions }),
          };
          if (Object.keys(patch).length > 0) onSave(set.id, patch);
          setEditing(false);
        }}
      />
    );
  }

  // Sets and whole exercises swipe-delete (ADR 014); the row swipes only while editable.
  const row = (
    <View
      style={[styles.setRow, { backgroundColor: c.surface2, borderColor: c.border }]}
      testID={`set-row-${set.setNumber}`}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setNumber, { color: c.textMuted }]}>#{set.setNumber}</Text>
      <Pressable
        disabled={!canEdit}
        onPress={() => setEditing(true)}
        style={styles.setValues}
        accessibilityLabel={canEdit ? `Edytuj serię ${set.setNumber}` : undefined}
      >
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setBig, tabularNums, { color: c.text }]}>{formatNumber(set.weight)}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setUnit, { color: c.textMuted }]}>kg</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setTimes, { color: c.text }]}>×</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setBig, tabularNums, { color: c.text }]}>{set.repetitions}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setUnit, { color: c.textMuted }]}>powt.</Text>
      </Pressable>
      {canEdit ? (
        <View style={styles.setActions}>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edytuj serię"
            onPress={() => setEditing(true)}
            style={[styles.smallButton, { backgroundColor: c.surface3 }]}
          >
            <Icon name="pencil" size={13} color={c.textSub} />
          </Pressable>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Usuń serię"
            testID={`set-delete-${set.setNumber}`}
            onPress={() => onDelete(set.id)}
            style={[styles.smallButton, { backgroundColor: c.surface3 }]}
          >
            <Icon name="bin" size={13} color={c.textMuted} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
  return canEdit ? <SwipeToDelete onDelete={() => onDelete(set.id)}>{row}</SwipeToDelete> : row;
}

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
  onToggle,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onDeleteItem,
  onUpdateNotes,
  swapChoices,
  onSwap,
}: ItemCardProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [draft, setDraft] = useState<DraftValues | null>(null);
  const [wasExpanded, setWasExpanded] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [notesValue, setNotesValue] = useState(item.notes ?? "");
  const nextSetNumber = Math.max(0, ...item.sets.map((s) => s.setNumber)) + 1;
  const defaults = () => draftDefaults({ sets: item.sets, previousSets, stats });
  const stored = isExpanded && canEdit ? loadProgressionSettings() : null;
  // The exercise's own rep range (#137) replaces the device-wide one.
  const progression = stored && { ...stored, ...exerciseRepRange(item.exercise, stored.ranges) };
  const advice = progression?.enabled ? progressionAdvice(history, progression, loadWeightStep()) : null;
  const adviceCopy = advice && adviceText(advice, history?.weeklySets ?? null);
  const suggestion = progression && advice && history ? suggestedSet(advice, history.sessions[0]!, nextSetNumber, progression) : null;

  // One tap saves the set (#167); without any known values the editor opens instead of saving 0 kg × 1.
  const addSetNow = (v: DraftValues) => onAddSet(item.id, { weight: Number(v.weight), repetitions: Number(v.reps) });
  const hasLastValues = item.sets.length > 0 || !!previousSets?.some((p) => p.setNumber === 1) || !!stats;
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

  const card = (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) },
      ]}
      testID={`item-card-${number}`}
    >
      <Pressable
        accessibilityRole="button"
        testID={`item-header-${number}`}
        onPress={() => onToggle(item.id)}
        style={styles.header}
      >
        <View style={styles.headerMain}>
          <View style={styles.nameRow}>
            <Text style={[styles.numberChip, { backgroundColor: c.surface2, color: c.textSub }]}>
              #{number}
            </Text>
            <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
              {item.exercise.name}
            </Text>
          </View>
          <View style={styles.tags}>
            {item.exercise.muscleGroups.map((g) => (
              <Text key={g} style={[styles.tag, { color: c.tagText, backgroundColor: c.tagBg }]}>
                {MUSCLE_GROUPS.find((m) => m.value === g)?.label ?? g}
              </Text>
            ))}
            <Text style={[styles.count, { color: c.textMuted }]}>
              · {item.sets.length} {setsWord(item.sets.length)}
            </Text>
          </View>
          {item.previousNote ? (
            <View
              style={[styles.carry, { backgroundColor: c.surface2, borderColor: c.border }]}
              testID={`item-previous-note-${number}`}
            >
              <Text style={[styles.carryLabel, { color: c.a2 }]}>Uwaga:</Text>
              <Text numberOfLines={1} style={[styles.carryText, { color: c.textSub }]}>
                {`"${item.previousNote}"`}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.headerButtons}>
          <ExercisePhotoButton photos={item.exercise.photos} exerciseName={item.exercise.name} thumbnail />
          {swapChoices?.length && onSwap ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Zamień ćwiczenie"
              testID={`item-swap-${number}`}
              onPress={() => setSwapOpen(true)}
              style={[styles.swap, { backgroundColor: c.surface2 }]}
            >
              <Text style={[styles.swapText, { color: c.textSub }]}>Zamień</Text>
            </Pressable>
          ) : null}
          {canEdit ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Usuń ćwiczenie"
              testID={`item-delete-${number}`}
              onPress={() => onDeleteItem(item.id)}
              style={[styles.headerButton, { backgroundColor: c.surface2 }]}
            >
              <Icon name="bin" size={13} color={c.textMuted} />
            </Pressable>
          ) : null}
          <View style={[styles.headerButton, { backgroundColor: c.surface2 }]}>
            <View style={{ transform: [{ rotate: isExpanded ? "180deg" : "0deg" }] }}>
              <Icon name="chevronDown" color={c.textMuted} />
            </View>
          </View>
        </View>
      </Pressable>

      {isExpanded ? (
        <View style={[styles.body, { borderTopColor: c.border }]}>
          {stats ? (
            <View style={styles.summary}>
              <Text style={[styles.summaryLine, tabularNums, { color: c.textMuted }]}>
                Ostatnio:{" "}
                <Text style={[styles.summaryValue, { color: c.textSub }]}>
                  {lastSetsSummary ?? `${formatNumber(stats.lastWeight)} kg × ${stats.lastReps}`}
                </Text>
              </Text>
              <Text style={[styles.summaryLine, tabularNums, { color: c.textMuted }]}>
                Rekord:{" "}
                <Text style={[styles.summaryValue, { color: c.a2 }]}>
                  {formatNumber(stats.maxWeight)} kg × {stats.maxWeightReps}
                </Text>
              </Text>
            </View>
          ) : null}

          {adviceCopy ? (
            <View testID={`item-advice-${number}`} style={[styles.advice, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
              <Text style={[styles.adviceTitle, { color: c.a2 }]}>{adviceCopy.title}</Text>
              <Text style={[styles.adviceText, { color: c.textSub }]}>{adviceCopy.text}</Text>
            </View>
          ) : null}

          {item.sets.length === 0 && !draft ? (
            <View style={styles.sets}>
              <Text style={[styles.empty, { color: c.textMuted }]}>Brak zapisanych serii.</Text>
              {chips}
            </View>
          ) : (
            <View style={styles.sets}>
              {item.sets.map((s) => (
                <SetRow
                  key={s.id}
                  set={s}
                  canEdit={canEdit}
                  onSave={onUpdateSet}
                  onDelete={onDeleteSet}
                />
              ))}
              {chips}
              {draft && canEdit ? (
                <SetEditor
                  key={`${draft.weight}|${draft.reps}`}
                  setNumber={nextSetNumber}
                  initialWeight={draft.weight}
                  initialReps={draft.reps}
                  testIDPrefix="draft"
                  onCancel={() => setDraft(null)}
                  onConfirm={(weight, repetitions) => {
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
              <Pressable hitSlop={HIT_SLOP_Y}
                accessibilityRole="button"
                testID={`item-notes-toggle-${number}`}
                onPress={toggleNotes}
                style={[styles.addSet, { backgroundColor: c.surface2, borderColor: c.border }]}
              >
                <Text style={[styles.addSetText, { color: c.textSub }]}>
                  {editingNotes ? "Ukryj notatki" : "Notatki"}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {editingNotes ? (
            <View style={[styles.notesEditor, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
              <Text style={[styles.notesTitle, { color: c.text }]}>Notatka do ćwiczenia</Text>
              <TextInput
                testID={`item-notes-input-${number}`}
                value={notesValue}
                onChangeText={setNotesValue}
                placeholder="Wpisz notatkę..."
                placeholderTextColor={c.textMuted}
                selectionColor={c.a1}
                multiline
                autoFocus
                textAlignVertical="top"
                style={[
                  styles.notesInput,
                  { color: c.text, backgroundColor: c.surface, borderColor: c.borderMed },
                ]}
              />
              <View style={styles.notesButtons}>
                <Pressable hitSlop={HIT_SLOP}
                  accessibilityRole="button"
                  testID={`item-notes-cancel-${number}`}
                  onPress={() => {
                    Keyboard.dismiss();
                    setNotesValue(item.notes ?? "");
                    setEditingNotes(false);
                  }}
                  style={[styles.notesCancel, { backgroundColor: c.surface3 }]}
                >
                  <Text style={[styles.notesButtonText, { color: c.textMuted }]}>Anuluj</Text>
                </Pressable>
                <Pressable hitSlop={HIT_SLOP_Y}
                  accessibilityRole="button"
                  testID={`item-notes-save-${number}`}
                  onPress={saveNotes}
                  style={[styles.notesSave, { backgroundColor: c.btnBg }]}
                >
                  <Text style={[styles.notesButtonText, { color: c.onAccent }]}>Zapisz notatkę</Text>
                </Pressable>
              </View>
            </View>
          ) : item.notes ? (
            <Pressable
              disabled={!canEdit}
              testID={`item-notes-${number}`}
              onPress={toggleNotes}
              style={[styles.notesShown, { backgroundColor: c.surface2, borderColor: c.border }]}
            >
              <Text style={[styles.notesShownLabel, { color: c.textMuted }]}>Notatka:</Text>
              <Text style={[styles.notesShownText, { color: c.text }]}>{item.notes}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {swapChoices?.length && onSwap ? (
        <Modal isOpen={swapOpen} onClose={() => setSwapOpen(false)} title="Zamień ćwiczenie">
          <View style={styles.swapList}>
            {swapChoices.map((choice) => (
              <Button
                key={choice.id}
                variant="secondary"
                fullWidth
                testID={`item-swap-choice-${choice.id}`}
                onPress={() => {
                  setSwapOpen(false);
                  onSwap(item.id, choice.id);
                }}
              >
                {choice.name}
              </Button>
            ))}
          </View>
        </Modal>
      ) : null}
    </View>
  );
  // A collapsed card swipes as a whole; an expanded one only lets its sets swipe (the wrapper stays, so the card keeps its state).
  return canEdit ? <SwipeToDelete disabled={isExpanded} onDelete={() => onDeleteItem(item.id)}>{card}</SwipeToDelete> : card;
});

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    padding: 16,
  },
  headerMain: { flex: 1, minWidth: 0, paddingRight: 8 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  numberChip: {
    fontFamily: fonts.dmSans[700],
    fontVariant: ["tabular-nums"],
    fontSize: typeScale.label,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  name: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 22.5 },
  tags: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 8 },
  tag: {
    fontFamily: fonts.dmSans[600],
    fontSize: typeScale.label,
    lineHeight: 15,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  count: { fontFamily: fonts.dmSans[500], fontSize: typeScale.label, lineHeight: 16.5, marginLeft: 4 },
  headerButtons: { flexDirection: "row", alignItems: "center", gap: 8 },
  swap: { height: 32, borderRadius: 8, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  swapText: { fontFamily: fonts.dmSans[600], fontSize: 12 },
  swapList: { gap: 8 },
  headerButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { borderTopWidth: 1, paddingHorizontal: 16, paddingBottom: 16, paddingTop: 4 },
  summary: { marginTop: 8, marginBottom: 12, paddingHorizontal: 4, gap: 2 },
  summaryLine: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, lineHeight: 16.5 },
  summaryValue: { fontFamily: fonts.dmSans[600] },
  empty: {
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: "center",
    paddingVertical: 16,
  },
  advice: { marginBottom: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  adviceTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  adviceText: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  sets: { gap: 8, marginBottom: 12 },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  setNumber: {
    width: 24,
    textAlign: "center",
    fontFamily: fonts.dmSans[700],
    fontVariant: ["tabular-nums"],
    fontSize: 12,
  },
  setValues: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
  },
  setBig: { fontFamily: pwaBarlow[800], fontSize: 18 },
  setUnit: { fontFamily: fonts.dmSans[500], fontSize: 12 },
  setTimes: { fontFamily: fonts.dmSans[700], fontSize: 14, opacity: 0.4, paddingHorizontal: 2 },
  setActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  smallButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  carry: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  carryLabel: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 16.5 },
  carryText: {
    flex: 1,
    fontFamily: fonts.dmSans[400],
    fontStyle: "italic",
    fontSize: typeScale.label,
    lineHeight: 16.5,
  },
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
  notesEditor: { marginTop: 12, borderRadius: 16, borderWidth: 1.5, padding: 14 },
  notesTitle: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 8 },
  notesInput: {
    minHeight: 64,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
  },
  notesButtons: { flexDirection: "row", gap: 8, marginTop: 10 },
  notesCancel: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    justifyContent: "center",
  },
  notesSave: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  notesButtonText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  notesShown: { marginTop: 10, borderRadius: 12, borderWidth: 1, padding: 12 },
  notesShownLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: typeScale.label,
    lineHeight: 16.5,
    marginBottom: 2,
  },
  notesShownText: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 19.5 },
  addSetText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
});
