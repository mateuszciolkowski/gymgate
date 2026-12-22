import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { setsWord } from "@/domain/formatters";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { exerciseTargetSets } from "@/domain/progression";
import type { WorkoutItem } from "@/domain/types";
import { loadProgressionSettings } from "@/features/settings/progressionStore";
import { fonts, typeScale, pwaBarlow, useTheme } from "@/theme";
import { Button, Icon, Modal } from "@/ui";
import { ExercisePhotoButton } from "./ExercisePhotoButton";

/**
 * The exercise card's tappable header: number, name, machine chip (#304), muscle tags, carry-over note, photo, "⋯"
 * (sheet with note, machine, swap and delete; #334) and chevron.
 */
export function WorkoutItemHeader({
  item,
  number,
  isExpanded,
  canEdit,
  canSwap,
  onToggle,
  onOpenSwap,
  onDelete,
  machineChip,
  onOpenMachine,
  machineLabel,
  hasNote = false,
  onEditNote,
  info,
  supersetLabel = null,
  onLinkSuperset,
  onUnlink,
}: {
  item: WorkoutItem;
  number: number;
  isExpanded: boolean;
  canEdit: boolean;
  canSwap: boolean;
  onToggle: () => void;
  onOpenSwap: () => void;
  onDelete: () => void;
  /** "Brama szeroka · Dom", only for a non-standard machine; plain text, the action is in the menu (#332). */
  machineChip?: string | null;
  /** Machine-type exercise that can be edited: "Wybierz maszynę" in the menu opens the machine sheet. */
  onOpenMachine?: () => void;
  /** Current machine shown under "Wybierz maszynę", e.g. "Standardowa · FitFabric". */
  machineLabel?: string;
  /** The exercise already has a note: the menu says "Edytuj notatkę", else "Dodaj notatkę" (#334). */
  hasNote?: boolean;
  /** Opens the note editor (expanding the card); undefined hides the menu entry. */
  onEditNote?: () => void;
  /** "Ostatnio" and "Rekord" moved off the card (#333): one tap away, at the top of the menu. */
  info?: { last?: string; record?: string };
  /** "A1"/"A2" of the exercise's superset pair (#341), shown in place of "#n"; null outside a pair. */
  supersetLabel?: string | null;
  /** "⇄ Połącz w superserię": opens the pair dialog; set only for an exercise outside a pair. */
  onLinkSuperset?: () => void;
  /** "Rozłącz superserię": set only for an exercise in a pair. */
  onUnlink?: () => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [moreOpen, setMoreOpen] = useState(false);
  // Progress towards the planned working sets (#304).
  const done = item.sets.length;
  const target = exerciseTargetSets(item.exercise.id, loadProgressionSettings()).sets;
  const reached = done >= target;
  const run = (action: () => void) => () => {
    setMoreOpen(false);
    action();
  };
  // The next window (swap, machine) opens only once this one is gone (iOS cannot present it during the fade-out); at the latest after 400 ms.
  const pendingOpen = useRef<(() => void) | null>(null);
  const flushOpen = () => {
    const open = pendingOpen.current;
    pendingOpen.current = null;
    open?.();
  };
  const openAfterClose = (open: () => void) => {
    pendingOpen.current = open;
    setMoreOpen(false);
    setTimeout(flushOpen, 400);
  };
  const buttons = 1 + (item.exercise.photos?.length ? 1 : 0) + (canSwap || canEdit ? 1 : 0);
  const buttonsWidth = buttons * (BUTTON + BUTTONS_GAP);
  return (
    <>
      <View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          testID={`item-header-${number}`}
          onPress={onToggle}
          style={styles.header}
        >
          <View style={styles.nameRow}>
            <Text style={[styles.numberChip, { backgroundColor: c.surface2, color: c.textSub }]}>
              {supersetLabel ?? `#${number}`}
            </Text>
            <Text numberOfLines={2} style={[styles.name, display(700, true), { color: c.text }]}>
              {item.exercise.name}
            </Text>
          </View>
          {machineChip ? (
            <View testID={`item-machine-chip-${number}`} style={[styles.machineChip, { backgroundColor: c.surface2, borderColor: c.border }]}>
              <Text numberOfLines={1} style={[styles.machineChipText, { color: c.textSub }]}>
                {machineChip}
              </Text>
            </View>
          ) : null}
          <View style={[styles.row2, { paddingRight: buttonsWidth }]}>
            <View style={styles.tags}>
              {mainPartLabels(item.exercise).map((p) => (
                <Text key={p} style={[styles.tag, { color: c.tagText, backgroundColor: c.tagBg }]}>
                  {p}
                </Text>
              ))}
              <Text testID={`item-sets-progress-${number}`} style={[styles.count, { color: reached ? c.a2 : c.textMuted }]}>
                · {reached ? "✓ " : ""}{done}/{target} {setsWord(target)}
              </Text>
            </View>
          </View>
        </Pressable>
        {/* Over the toggle, not inside it: a button nested in a button cannot be reached with VoiceOver or TalkBack. */}
        <View style={styles.headerButtons} pointerEvents="box-none">
          <ExercisePhotoButton
            photos={item.exercise.photos}
            exerciseName={item.exercise.name}
            thumbnail
            size={BUTTON}
          />
          {canSwap || canEdit ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Więcej akcji"
              testID={`item-more-${number}`}
              onPress={() => setMoreOpen(true)}
              style={[styles.headerButton, { backgroundColor: c.surface2 }]}
            >
              <Icon name="more" color={c.textMuted} />
            </Pressable>
          ) : null}
          <View pointerEvents="none" style={[styles.headerButton, { backgroundColor: c.surface2 }]}>
            <View style={{ transform: [{ rotate: isExpanded ? "180deg" : "0deg" }] }}>
              <Icon name="chevronDown" color={c.textMuted} />
            </View>
          </View>
        </View>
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
      <Modal
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={item.exercise.name}
        maxWidth="sm"
        onDismiss={flushOpen}
      >
        <View style={styles.actions}>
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
              variant="danger"
              testID={`item-delete-${number}`}
              onPress={run(onDelete)}
            >
              Usuń ćwiczenie
            </Button>
          ) : null}
          <Button
            fullWidth
            size="lg"
            variant="ghost"
            testID={`item-more-cancel-${number}`}
            onPress={() => setMoreOpen(false)}
          >
            Anuluj
          </Button>
        </View>
      </Modal>
    </>
  );
}

/** Side of the header's photo, "⋯" and chevron. */
const BUTTON = 32;
const BUTTONS_GAP = 6;

const styles = StyleSheet.create({
  header: { padding: 16 },
  nameRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  machineChip: { alignSelf: "flex-start", maxWidth: "100%", marginTop: 6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  machineChipText: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 16.5 },
  row2: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: BUTTON,
    marginTop: 8,
  },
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
  tags: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  tag: {
    fontFamily: fonts.dmSans[600],
    fontSize: typeScale.label,
    lineHeight: 15,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  count: {
    fontFamily: fonts.dmSans[500],
    fontSize: typeScale.label,
    lineHeight: 16.5,
    marginLeft: 4,
  },
  carry: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: -6,
    marginHorizontal: 16,
    marginBottom: 16,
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
  headerButtons: { position: "absolute", right: 16, bottom: 16, flexDirection: "row", alignItems: "center", gap: BUTTONS_GAP },
  actions: { gap: 10 },
  info: { paddingHorizontal: 4, gap: 2 },
  infoLine: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, lineHeight: 16.5, fontVariant: ["tabular-nums"] },
  infoValue: { fontFamily: fonts.dmSans[600] },
  headerButton: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
