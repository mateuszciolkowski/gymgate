import { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { bodyPartLabel, bodyParts, EQUIPMENT, muscleLabel } from "@/domain/muscles";
import { fonts, useTheme } from "@/theme";
import { FilterChip, FormField, Icon } from "@/ui";
import { MusclePickerModal } from "./MusclePickerModal";
import { MuscleRoleSwitch } from "./MuscleRoleSwitch";

/** "Sprzęt" chips and the detailed muscles with their roles in the exercise form (ADR 029, #304). */
export function ExerciseMusclesFields({
  muscles,
  primary,
  equipment,
  disabled,
  onMuscles,
  onRole,
  onEquipment,
}: {
  muscles: string[];
  /** Resolved primary muscles (at least one while any muscle is picked). */
  primary: string[];
  equipment: string | null;
  disabled: boolean;
  onMuscles: (muscles: string[]) => void;
  onRole: (muscle: string, main: boolean) => void;
  onEquipment: (equipment: string | null) => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  return (
    <>
      <FormField label="Sprzęt">
        <View style={styles.chips}>
          {[...EQUIPMENT, { value: null, label: "Nie podano" }].map((e) => (
            <FilterChip
              key={e.value ?? "none"}
              testID={`exercise-equipment-${e.value ?? "none"}`}
              label={e.label}
              isActive={equipment === e.value}
              onPress={() => !disabled && onEquipment(e.value)}
            />
          ))}
        </View>
      </FormField>

      <FormField label="Grupy mięśniowe">
        <Pressable
          accessibilityRole="button"
          testID="exercise-muscles"
          disabled={disabled}
          onPress={() => {
            // Blur first, otherwise iOS gives the focus back to the previous field when the modal closes.
            Keyboard.dismiss();
            setOpen(true);
          }}
          style={[styles.field, { backgroundColor: c.surface, borderColor: c.borderMed, opacity: disabled ? 0.5 : 1 }]}
        >
          <Text style={[styles.text, { color: c.text }]}>
            {muscles.length > 0 ? bodyParts(muscles).map(bodyPartLabel).join(", ") : "-- Wybierz mięśnie --"}
          </Text>
          <Icon name="chevronDown" size={14} color={c.text} />
        </Pressable>
        <View style={styles.roles}>
          {muscles.map((m) => (
            <View key={m} style={styles.role}>
              <Text style={[styles.muscle, { color: c.text }]}>{muscleLabel(m)}</Text>
              <MuscleRoleSwitch
                testID={`exercise-muscle-role-${m}`}
                label={muscleLabel(m)}
                primary={primary.includes(m)}
                lockMain={primary.length === 1}
                disabled={disabled}
                onChange={(main) => onRole(m, main)}
              />
            </View>
          ))}
        </View>
        {muscles.length > 0 ? (
          <Text style={[styles.hint, { color: c.textMuted }]}>Główna liczy się jako cała seria, dodatkowa jako pół serii.</Text>
        ) : null}
      </FormField>
      <MusclePickerModal
        isOpen={open}
        title="Grupy mięśniowe"
        picked={muscles}
        testID="exercise-muscles"
        onChange={onMuscles}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  field: {
    minHeight: 50,
    paddingHorizontal: 15,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  text: { flex: 1, fontFamily: fonts.dmSans[400], fontSize: 14 },
  roles: { gap: 10, marginTop: 10 },
  role: { gap: 6 },
  muscle: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19.5 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 17, marginTop: 8 },
});
