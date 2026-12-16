import { Pressable, StyleSheet, Text, View } from "react-native";
import { setsWord } from "@/domain/formatters";
import { mainPartLabels } from "@/domain/exerciseFilter";
import type { WorkoutItem } from "@/domain/types";
import { fonts, typeScale, pwaBarlow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ExercisePhotoButton } from "./ExercisePhotoButton";

/** The exercise card's tappable header: number, name, muscle tags, carry-over note, photo, "Zamień", bin and chevron. */
export function WorkoutItemHeader({
  item,
  number,
  isExpanded,
  canEdit,
  canSwap,
  onToggle,
  onOpenSwap,
  onDelete,
}: {
  item: WorkoutItem;
  number: number;
  isExpanded: boolean;
  canEdit: boolean;
  canSwap: boolean;
  onToggle: () => void;
  onOpenSwap: () => void;
  onDelete: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      testID={`item-header-${number}`}
      onPress={onToggle}
      style={styles.header}
    >
      <View style={styles.nameRow}>
        <Text style={[styles.numberChip, { backgroundColor: c.surface2, color: c.textSub }]}>
          #{number}
        </Text>
        <Text numberOfLines={2} style={[styles.name, { color: c.text }]}>
          {item.exercise.name}
        </Text>
      </View>
      <View style={styles.row2}>
        <View style={styles.tags}>
          {mainPartLabels(item.exercise).map((p) => (
            <Text key={p} style={[styles.tag, { color: c.tagText, backgroundColor: c.tagBg }]}>
              {p}
            </Text>
          ))}
          <Text style={[styles.count, { color: c.textMuted }]}>
            · {item.sets.length} {setsWord(item.sets.length)}
          </Text>
        </View>
        <View style={styles.headerButtons}>
          <ExercisePhotoButton photos={item.exercise.photos} exerciseName={item.exercise.name} thumbnail size={32} />
          {canSwap ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Zamień ćwiczenie"
              testID={`item-swap-${number}`}
              onPress={onOpenSwap}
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
              onPress={onDelete}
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { padding: 16 },
  nameRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  row2: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8 },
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
  tags: { flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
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
  headerButtons: { flexDirection: "row", alignItems: "center", gap: 6 },
  swap: { height: 32, borderRadius: 8, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  swapText: { fontFamily: fonts.dmSans[600], fontSize: 12 },
  headerButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
