import { useState, type ReactNode } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { EQUIPMENT, muscleLabel, toLegacy } from "@/domain/muscles";
import { exerciseRepRange } from "@/domain/progression";
import { loadProgressionSettings } from "@/features/settings/progressionStore";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Button, FilterChip, FormField, Icon } from "@/ui";
import { MusclePickerModal } from "./MusclePickerModal";

const KINDS: Array<{ value: boolean | null; label: string; id: string }> = [
  { value: true, label: "Wielostawowe", id: "true" },
  { value: false, label: "Izolowane", id: "false" },
  { value: null, label: "Automatycznie", id: "auto" },
];

/** The "Główne" muscles and "Sprzęt" chips, then the "Pomocnicze" muscles and "Rodzaj ruchu" of the exercise form (ADR 029/030, #304). */
export function ExerciseMusclesFields({
  main,
  secondary,
  equipment,
  compound,
  disabled,
  onMain,
  onSecondary,
  onEquipment,
  onCompound,
  short = false,
  children,
}: {
  main: string[];
  secondary: string[];
  equipment: string | null;
  compound: boolean | null;
  disabled: boolean;
  onMain: (muscles: string[]) => void;
  onSecondary: (muscles: string[]) => void;
  onEquipment: (equipment: string | null) => void;
  onCompound: (compound: boolean | null) => void;
  /** Start with only the main muscles and the equipment; the rest waits under "Więcej" (#483). */
  short?: boolean;
  /** More of the form's fields that belong under "Więcej". */
  children?: ReactNode;
}) {
  const [more, setMore] = useState(!short);
  const { theme } = useTheme();
  const c = theme.colors;
  const [picking, setPicking] = useState<"main" | "secondary" | null>(null);
  const range = exerciseRepRange({ id: "", muscleGroups: toLegacy([...main, ...secondary]), compound, equipment }, loadProgressionSettings());

  const block = (role: "main" | "secondary", label: string, muscles: string[], onChange: (m: string[]) => void) => (
    <FormField label={label}>
      <View style={styles.chips}>
        {muscles.map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityLabel={`Usuń: ${muscleLabel(m)}`}
            testID={`exercise-${role}-remove-${m}`}
            disabled={disabled}
            onPress={() => onChange(muscles.filter((x) => x !== m))}
            style={[
              styles.chip,
              role === "main"
                ? { backgroundColor: c.recordBg, borderColor: c.a1 }
                : { backgroundColor: c.surface2, borderColor: c.border },
            ]}
          >
            <Text style={[styles.chipText, { color: role === "main" ? c.recordText : c.textSub }]}>{muscleLabel(m)}</Text>
            <Icon name="close" size={11} color={c.textMuted} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          testID={`exercise-${role}-add`}
          disabled={disabled}
          onPress={() => {
            // Blur first, otherwise iOS gives the focus back to the previous field when the modal closes.
            Keyboard.dismiss();
            setPicking(role);
          }}
          style={[styles.chip, styles.add, { borderColor: c.borderMed }]}
        >
          <Text style={[styles.chipText, { color: c.a2 }]}>+ Dodaj</Text>
        </Pressable>
      </View>
    </FormField>
  );

  return (
    <>
      {block("main", "Główne mięśnie", main, onMain)}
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

      {more ? (
        <>
          {block("secondary", "Pomocnicze mięśnie", secondary, onSecondary)}
          <FormField label="Rodzaj ruchu">
            <View accessibilityRole="radiogroup" style={[styles.segment, { backgroundColor: c.surface2 }]}>
              {KINDS.map((k) => {
                const on = compound === k.value;
                return (
                  <Pressable
                    key={k.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    testID={`exercise-compound-${k.id}`}
                    disabled={disabled}
                    onPress={() => onCompound(k.value)}
                    style={[styles.option, on && { backgroundColor: c.surface, boxShadow: toBoxShadow(theme.shadow) }]}
                  >
                    <Text style={[styles.optionText, { color: on ? c.text : c.textMuted }]}>{k.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text testID="exercise-compound-hint" style={[styles.hint, { color: c.textMuted }]}>
              Domyślny zakres: {range.repMin}–{range.repMax}
            </Text>
          </FormField>
          {children}
        </>
      ) : (
        <Button variant="ghost" testID="exercise-more" onPress={() => setMore(true)} style={styles.more}>
          Więcej
        </Button>
      )}
      <MusclePickerModal
        isOpen={picking !== null}
        title={picking === "main" ? "Główne mięśnie" : "Pomocnicze mięśnie"}
        picked={picking === "main" ? main : secondary}
        exclude={picking === "secondary" ? main : undefined}
        testID={`exercise-${picking ?? "main"}`}
        onChange={picking === "main" ? onMain : onSecondary}
        onClose={() => setPicking(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  more: { alignSelf: "flex-start", marginBottom: 8 },
  add: { borderStyle: "dashed" },
  chipText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  segment: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 12 },
  option: { flex: 1, minHeight: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  optionText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 17, marginTop: 8 },
});
