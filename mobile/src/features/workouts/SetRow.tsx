import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { WorkoutSet } from "@/domain/types";
import { formatNumber } from "@/domain/numberFormat";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { SetEditor } from "./SetEditor";
import { SwipeToDelete } from "./SwipeToDelete";

export function SetRow({
  set,
  canEdit,
  bodyweight = false,
  onSave,
  onDelete,
}: {
  set: WorkoutSet;
  canEdit: boolean;
  bodyweight?: boolean;
  onSave: (setId: string, data: { weight?: number; repetitions?: number }) => void;
  onDelete: (id: string) => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <SetEditor
        setNumber={set.setNumber}
        initialWeight={set.weight}
        initialReps={String(set.repetitions)}
        testIDPrefix={`set-${set.setNumber}`}
        bodyweight={bodyweight}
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
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setBig, display(800), tabularNums, { color: c.text }]}>{formatNumber(set.weight)}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setUnit, { color: c.textMuted }]}>kg</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setTimes, { color: c.text }]}>×</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setBig, display(800), tabularNums, { color: c.text }]}>{set.repetitions}</Text>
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

const styles = StyleSheet.create({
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
});
