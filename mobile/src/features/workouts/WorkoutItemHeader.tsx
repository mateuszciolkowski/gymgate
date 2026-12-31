import { workSets } from "@/domain/timedSets";
import { useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { exerciseTargetSets } from "@/domain/progression";
import type { WorkoutItem } from "@/domain/types";
import type { WeightUnit } from "@/domain/weightUnit";
import { workoutLine } from "@/domain/workoutLine";
import { loadProgressionSettings } from "@/features/settings/progressionStore";
import { fonts, typeScale, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, Modal, useOpenAfterClose } from "@/ui";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { GymPhoto } from "./GymPhoto";

/**
 * The tappable header of an exercise (ADR 080, PWA WorkoutItemHeader). Closed: one row with the number (✓ when done), the name
 * and what is done or planned. Open: a larger name, the photo, "⋯" (sheet with note, machine, swap and delete; #334), the
 * machine (#304) and the carry-over note.
 */
export function WorkoutItemHeader({
  item,
  gymId,
  number,
  isExpanded,
  canEdit,
  canSwap,
  onToggle,
  onOpenSwap,
  onDelete,
  skips = false,
  onOpenHistory,
  machineChip,
  machineAsk,
  onOpenMachine,
  machineLabel,
  hasNote = false,
  onEditNote,
  info,
  supersetLabel = null,
  onTab,
  onLinkSuperset,
  onUnlink,
  timed = false,
  onToggleTimed,
  unit,
}: {
  item: WorkoutItem;
  /** Gym of the workout: the menu then has "Moje zdjęcie", the user's own photo (#502, #656). */
  gymId?: string | null;
  number: number;
  isExpanded: boolean;
  canEdit: boolean;
  canSwap: boolean;
  /** Missing for the exercise that is a screen of its own (ADR 109): there is nothing to close. */
  onToggle?: () => void;
  onOpenSwap: () => void;
  onDelete: () => void;
  /** From the plan and still without a set: the menu says "Pomiń ćwiczenie" (#653). */
  skips?: boolean;
  /** "Zobacz historię" (#657); undefined hides the entry. */
  onOpenHistory?: () => void;
  /** "Brama szeroka · Dom", with its photo, only for a machine the user named; plain text, the action is in the menu (#332). */
  machineChip?: { text: string; thumb: string | null } | null;
  /** "Która to maszyna?": a quiet button in the place of the machine, which can be left alone (ADR 169). */
  machineAsk?: { text: string; thumbs: string[]; onOpen: () => void } | null;
  /** Machine-type exercise that can be edited: "Wybierz maszynę" in the menu opens the machine sheet. */
  onOpenMachine?: () => void;
  /** Current machine shown under "Wybierz maszynę", e.g. "Zwykła maszyna · FitFabric". */
  machineLabel?: string;
  /** The exercise already has a note: the menu says "Edytuj notatkę", else "Dodaj notatkę" (#334). */
  hasNote?: boolean;
  /** Opens the note editor; undefined hides the menu entry. */
  onEditNote?: () => void;
  /** "Ostatnio" and "Rekord" moved off the card (#333): one tap away, at the top of the menu. */
  info?: { last?: string; record?: string };
  /** "A1"/"A2" of the exercise's superset pair (#341), shown in place of "#n"; null outside a pair. */
  supersetLabel?: string | null;
  /** A screen of its own (ADR 109). "alone": its tab has the number too, so a narrow phone gives its place to the name. */
  onTab?: "alone" | "pair";
  /** "⇄ Połącz w superserię": opens the pair dialog; set only for an exercise outside a pair. */
  onLinkSuperset?: () => void;
  /** "Rozłącz superserię": set only for an exercise in a pair. */
  onUnlink?: () => void;
  /** Measured in time (#591); the switch in the menu says what a tap changes. */
  timed?: boolean;
  onToggleTimed?: () => void;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { width } = useWindowDimensions();
  const [moreOpen, setMoreOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  // The rare actions wait behind "Więcej" (ADR 151); a single one needs no second step.
  const [rareOpen, setRareOpen] = useState(false);
  // A machine has its own photo in its window (ADR 165).
  const ownPhoto = canEdit && !!gymId && !onOpenMachine;
  const rareCount = [ownPhoto, onToggleTimed, canEdit && onLinkSuperset, canEdit && onUnlink].filter(Boolean).length;
  // Progress towards the planned working sets (#304).
  const target = exerciseTargetSets(item.exercise.id, loadProgressionSettings()).sets;
  const done = workSets(item.sets).length >= target;
  const run = (action: () => void) => () => {
    setMoreOpen(false);
    action();
  };
  const { openAfterClose, onDismiss } = useOpenAfterClose(() => setMoreOpen(false));
  const photos = isExpanded && !!item.exercise.photos?.length;
  const more = isExpanded && (canSwap || canEdit);
  const line = workoutLine({ parts: mainPartLabels(item.exercise).join(", "), sets: item.sets, target, open: isExpanded, unit });
  const rareActions = (
    <>
      {ownPhoto ? (
        <Button fullWidth size="lg" variant="secondary" testID={`item-machine-photo-${number}`} onPress={() => openAfterClose(() => setPhotoOpen(true))}>
          Moje zdjęcie
        </Button>
      ) : null}
      {onToggleTimed ? (
        <Button fullWidth size="lg" variant="secondary" testID={`item-measure-${number}`} onPress={run(onToggleTimed)}>
          {timed ? "Zapisuj powtórzenia, nie czas" : "Zapisuj czas, nie powtórzenia"}
        </Button>
      ) : null}
      {canEdit && onLinkSuperset ? (
        <Button fullWidth size="lg" variant="secondary" testID={`item-superset-link-${number}`} onPress={() => openAfterClose(onLinkSuperset)}>
          ⇄ Połącz w superserię
        </Button>
      ) : null}
      {canEdit && onUnlink ? (
        <Button fullWidth size="lg" variant="secondary" testID={`item-superset-unlink-${number}`} onPress={run(onUnlink)}>
          Rozłącz superserię
        </Button>
      ) : null}
    </>
  );
  return (
    <>
      <View>
        <Pressable
          accessibilityRole={onToggle ? "button" : "header"}
          accessibilityState={onToggle && { expanded: isExpanded }}
          disabled={!onToggle}
          testID={`item-header-${number}`}
          onPress={onToggle}
          style={[styles.header, isExpanded && styles.headerOpen, { paddingRight: PADDING + (photos ? BUTTON + GAP : 0) + (more ? BUTTON - 8 + GAP : 0) }]}
        >
          {onTab === "alone" && width < 360 ? null : (
            <View
              style={[
                styles.marker,
                { backgroundColor: c.surface2, borderColor: c.surface2 },
                done && (onTab || !isExpanded) ? { backgroundColor: c.recordBg, borderColor: c.recordBg } : isExpanded && { backgroundColor: c.surface, borderColor: c.a1 },
              ]}
            >
              {done && (onTab || !isExpanded) && !supersetLabel ? (
                <View accessible accessibilityLabel="Zrobione" testID={`item-done-${number}`}>
                  <Icon name="check" size={15} strokeWidth={3} color={c.a2} />
                </View>
              ) : (
                <Text style={[styles.markerText, tabularNums, { color: isExpanded || supersetLabel ? c.a2 : c.textSub }]}>{supersetLabel ?? number}</Text>
              )}
            </View>
          )}
          <View style={styles.main}>
            <Text style={[styles.name, isExpanded && styles.nameOpen, display(isExpanded ? 700 : 600, true), { color: done && !isExpanded ? c.textSub : c.text }]}>
              {item.exercise.name}
            </Text>
            <Text testID={`item-sets-progress-${number}`} style={[styles.count, tabularNums, { color: isExpanded ? c.textSub : c.textMuted }]}>
              {supersetLabel && done ? <Text style={{ color: c.a2 }}>✓ </Text> : null}
              {line}
            </Text>
          </View>
          {more ? null : (
            <View style={{ transform: [{ rotate: isExpanded ? "180deg" : "0deg" }] }}>
              <Icon name="chevronDown" size={16} strokeWidth={2.4} color={c.textMuted} />
            </View>
          )}
        </Pressable>
        {/* Over the toggle, not inside it: a button nested in a button cannot be reached with VoiceOver or TalkBack. */}
        {photos || more ? (
          <View style={[styles.headerButtons, { right: more ? PADDING - 8 : PADDING + 16 + GAP }]} pointerEvents="box-none">
            {photos ? <ExercisePhotoButton photos={item.exercise.photos} exerciseName={item.exercise.name} thumbnail size={BUTTON} /> : null}
            {more ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Więcej akcji"
                testID={`item-more-${number}`}
                onPress={() => {
                  setRareOpen(false);
                  setMoreOpen(true);
                }}
                style={styles.headerButton}
              >
                <Icon name="more" size={18} color={c.textSub} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
      {isExpanded && machineChip ? (
        <View testID={`item-machine-chip-${number}`} style={[styles.machineChip, { backgroundColor: c.surface2, borderColor: c.border }]}>
          {machineChip.thumb ? <MachineThumb thumb={machineChip.thumb} size={28} /> : null}
          <Text numberOfLines={1} style={[styles.machineChipText, { color: c.textSub }]}>
            {machineChip.text}
          </Text>
        </View>
      ) : null}
      {isExpanded && machineAsk ? (
        <Pressable accessibilityRole="button" testID={`item-machine-ask-${number}`} hitSlop={8} onPress={machineAsk.onOpen} style={[styles.machineChip, styles.machineAsk, { borderColor: c.borderMed }]}>
          {machineAsk.thumbs.map((thumb, i) => <MachineThumb key={i} thumb={thumb} size={28} />)}
          <Text style={[styles.machineChipText, { color: c.textSub }]}>{machineAsk.text}</Text>
        </Pressable>
      ) : null}
      {isExpanded && item.previousNote ? (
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
      <Modal
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={item.exercise.name}
        maxWidth="sm"
        onDismiss={onDismiss}
        onBack={rareOpen ? () => setRareOpen(false) : undefined}
      >
        <View style={styles.actions}>
          {rareOpen ? rareActions : (
          <>
          {info?.last || info?.record ? (
            <View testID={`item-info-${number}`} style={styles.info}>
              {info.last ? (
                <Text style={[styles.infoLine, { color: c.textMuted }]}>
                  Ostatnio: <Text style={[styles.infoValue, { color: c.textSub }]}>{info.last}</Text>
                </Text>
              ) : null}
              {info.record ? (
                <Text style={[styles.infoLine, { color: c.textMuted }]}>
                  Rekord: <Text style={[styles.infoValue, { color: c.a2 }]}>{info.record}</Text>
                </Text>
              ) : null}
            </View>
          ) : null}
          {onOpenHistory ? (
            <Button fullWidth size="lg" variant="secondary" testID={`item-history-${number}`} onPress={() => openAfterClose(onOpenHistory)}>
              Zobacz historię
            </Button>
          ) : null}
          {canEdit && onEditNote ? (
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              testID={`item-note-${number}`}
              onPress={run(onEditNote)}
            >
              {hasNote ? "Edytuj notatkę" : "Dodaj notatkę"}
            </Button>
          ) : null}
          {onOpenMachine ? (
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              testID={`item-machine-${number}`}
              onPress={() => openAfterClose(onOpenMachine)}
            >
              {machineLabel ? `Wybierz maszynę\n${machineLabel}` : "Wybierz maszynę"}
            </Button>
          ) : null}
          {rareCount === 1 ? rareActions : null}
          {canSwap ? (
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              testID={`item-swap-${number}`}
              onPress={() => openAfterClose(onOpenSwap)}
            >
              Zamień na alternatywę
            </Button>
          ) : null}
          {canEdit ? (
            <Button
              fullWidth
              size="lg"
              variant={skips ? "secondary" : "danger"}
              testID={`item-delete-${number}`}
              onPress={run(onDelete)}
            >
              {skips ? "Pomiń ćwiczenie" : "Usuń ćwiczenie"}
            </Button>
          ) : null}
          {rareCount > 1 ? (
            <Button fullWidth size="lg" variant="ghost" testID={`item-rare-${number}`} onPress={() => setRareOpen(true)}>
              Więcej
            </Button>
          ) : null}
          </>
          )}
        </View>
      </Modal>
      {gymId ? (
        <Modal isOpen={photoOpen} onClose={() => setPhotoOpen(false)} title={item.exercise.name} subtitle="Moje zdjęcie">
          {photoOpen ? <GymPhoto exerciseId={item.exerciseId} gymId={gymId} /> : null}
        </Modal>
      ) : null}
    </>
  );
}

/** Side of the header's photo and "⋯". */
const BUTTON = 44;
const GAP = 12;
const PADDING = 14;

const styles = StyleSheet.create({
  header: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: GAP, paddingLeft: PADDING, paddingVertical: 8 },
  headerOpen: { paddingVertical: 12 },
  marker: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  markerText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
  main: { flex: 1, minWidth: 0 },
  name: { fontFamily: pwaBarlow[600], fontSize: 15, lineHeight: 20.5 },
  nameOpen: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 23.5 },
  count: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  machineChip: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", maxWidth: "90%", marginTop: -4, marginBottom: 12, marginHorizontal: PADDING, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  machineAsk: { borderStyle: "dashed", minHeight: 32 },
  machineChipText: { flexShrink: 1, fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5 },
  carry: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: -4,
    marginHorizontal: PADDING,
    marginBottom: 12,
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
  headerButtons: { position: "absolute", top: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: GAP },
  actions: { gap: 10 },
  info: { paddingHorizontal: 4, gap: 2 },
  infoLine: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, lineHeight: 16.5, fontVariant: ["tabular-nums"] },
  infoValue: { fontFamily: fonts.dmSans[600] },
  headerButton: { width: BUTTON, height: BUTTON, alignItems: "center", justifyContent: "center" },
});
