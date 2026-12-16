import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { fonts, typeScale, useTheme } from "@/theme";
import { HIT_SLOP, HIT_SLOP_Y } from "@/ui/touch";

/** The exercise note: the editor while editing, else the saved note (tap to edit). */
export function ExerciseNotes({
  number,
  notes,
  canEdit,
  editing,
  value,
  onChangeValue,
  onToggle,
  onCancel,
  onSave,
}: {
  number: number;
  notes: string | null | undefined;
  canEdit: boolean;
  editing: boolean;
  value: string;
  onChangeValue: (value: string) => void;
  onToggle: () => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (editing) {
    return (
      <View style={[styles.notesEditor, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
        <Text style={[styles.notesTitle, { color: c.text }]}>Notatka do ćwiczenia</Text>
        <TextInput
          testID={`item-notes-input-${number}`}
          value={value}
          onChangeText={onChangeValue}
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
            onPress={onCancel}
            style={[styles.notesCancel, { backgroundColor: c.surface3 }]}
          >
            <Text style={[styles.notesButtonText, { color: c.textMuted }]}>Anuluj</Text>
          </Pressable>
          <Pressable hitSlop={HIT_SLOP_Y}
            accessibilityRole="button"
            testID={`item-notes-save-${number}`}
            onPress={onSave}
            style={[styles.notesSave, { backgroundColor: c.btnBg }]}
          >
            <Text style={[styles.notesButtonText, { color: c.onAccent }]}>Zapisz notatkę</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  if (!notes) return null;
  return (
    <Pressable
      disabled={!canEdit}
      testID={`item-notes-${number}`}
      onPress={onToggle}
      style={[styles.notesShown, { backgroundColor: c.surface2, borderColor: c.border }]}
    >
      <Text style={[styles.notesShownLabel, { color: c.textMuted }]}>Notatka:</Text>
      <Text style={[styles.notesShownText, { color: c.text }]}>{notes}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
});
