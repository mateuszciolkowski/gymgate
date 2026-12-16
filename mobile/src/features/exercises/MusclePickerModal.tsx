import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BODY_PARTS, MUSCLES, muscleLabel, musclesOfPart } from "@/domain/muscles";
import { fonts, useTheme } from "@/theme";
import { Button, FilterChip, Icon, Modal } from "@/ui";

/** Filter button text: nothing, one whole body part, or a muscle count (#304). */
export function muscleFilterLabel(picked: readonly string[]): string {
  if (picked.length === 0) return "Partia";
  const part = BODY_PARTS.find((p) => {
    const muscles = musclesOfPart(p.value);
    return muscles.length === picked.length && muscles.every((m) => picked.includes(m));
  });
  return part ? `Partia: ${part.label}` : `Mięśnie: ${picked.length}`;
}

/** A body part tap: all of its (offered) muscles off when all are picked, else all on; result in MUSCLES order. */
export function togglePart(picked: readonly string[], part: string, exclude: readonly string[] = []): string[] {
  const muscles = musclesOfPart(part).filter((m) => !exclude.includes(m));
  const all = muscles.every((m) => picked.includes(m));
  return inMuscleOrder(all ? picked.filter((m) => !muscles.includes(m)) : [...picked, ...muscles]);
}

export function toggleMuscle(picked: readonly string[], muscle: string): string[] {
  return inMuscleOrder(picked.includes(muscle) ? picked.filter((m) => m !== muscle) : [...picked, muscle]);
}

const inMuscleOrder = (picked: readonly string[]) => MUSCLES.map((m) => m.value as string).filter((m) => picked.includes(m));

/**
 * Body parts with their detailed muscles (ADR 029): a part toggles all its muscles, a chip one muscle.
 * One picker for the list filter and the exercise form.
 */
export function MusclePickerModal({
  isOpen,
  title,
  picked,
  exclude = [],
  testID,
  onChange,
  onClose,
}: {
  isOpen: boolean;
  title: string;
  picked: readonly string[];
  /** Muscles not offered (the form's secondary picker leaves out the main ones, #304). */
  exclude?: readonly string[];
  testID: string;
  onChange: (picked: string[]) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.parts} keyboardShouldPersistTaps="handled">
        {BODY_PARTS.map((p) => {
          const muscles = musclesOfPart(p.value).filter((m) => !exclude.includes(m));
          if (muscles.length === 0) return null;
          const count = muscles.filter((m) => picked.includes(m)).length;
          const all = count === muscles.length;
          const some = count > 0 && !all;
          return (
            <View key={p.value} style={styles.part}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: all ? true : some ? "mixed" : false }}
                testID={`${testID}-part-${p.value}`}
                onPress={() => onChange(togglePart(picked, p.value, exclude))}
                style={styles.partRow}
              >
                <View style={[styles.box, { borderColor: c.borderMed, backgroundColor: all ? c.btnBg : some ? c.surface2 : c.surface }]}>
                  {all ? <Icon name="check" size={14} strokeWidth={3} color={c.onAccent} /> : null}
                  {some ? <View style={[styles.dash, { backgroundColor: c.a2 }]} /> : null}
                </View>
                <Text style={[styles.partText, { color: count > 0 ? c.a2 : c.text }]}>{p.label}</Text>
              </Pressable>
              {muscles.length > 1 ? (
                <View style={styles.chips}>
                  {muscles.map((m) => (
                    <FilterChip
                      key={m}
                      testID={`${testID}-muscle-${m}`}
                      label={muscleLabel(m)}
                      isActive={picked.includes(m)}
                      onPress={() => onChange(toggleMuscle(picked, m))}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button testID={`${testID}-clear`} variant="secondary" style={styles.flex} onPress={() => onChange([])}>
          Wyczyść
        </Button>
        <Button testID={`${testID}-done`} style={styles.flex} onPress={onClose}>
          Gotowe
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  parts: { gap: 14 },
  part: { gap: 8 },
  partRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  dash: { width: 10, height: 2.5, borderRadius: 2 },
  partText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingLeft: 32 },
  footer: { flexDirection: "row", gap: 10, marginTop: 16 },
  flex: { flex: 1 },
});
