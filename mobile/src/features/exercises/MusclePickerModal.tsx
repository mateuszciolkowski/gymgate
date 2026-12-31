import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BODY_PARTS, MUSCLES, muscleLabel, musclesOfPart } from "@/domain/muscles";
import { fonts, useTheme } from "@/theme";
import { Button, FilterChip, Modal } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

/** Set muscle filters, one per body part: "Klatka", "Barki: Przód barków", "Barki · 2" (ADR 170). */
export function partFilters(picked: readonly string[]): { part: string; label: string }[] {
  return BODY_PARTS.flatMap(({ value, label }) => {
    const all = musclesOfPart(value);
    const own = all.filter((m) => picked.includes(m));
    if (own.length === 0) return [];
    return [{ part: value, label: own.length === all.length ? label : own.length === 1 ? `${label}: ${muscleLabel(own[0]!)}` : `${label} · ${own.length}` }];
  });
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
 * Body parts as chips; tapping a part shows its detailed muscles (one part open at a time) with
 * "Wszystkie mięśnie: <part>" picking the whole part (ADR 029, ADR 034). A part with one muscle toggles it directly.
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
  const [open, setOpen] = useState<string | null>(null);
  const close = () => {
    setOpen(null);
    onClose();
  };
  const offered = (part: string) => musclesOfPart(part).filter((m) => !exclude.includes(m));
  const openPart = BODY_PARTS.find((p) => p.value === open && offered(p.value).length > 0);
  const openMuscles = openPart ? offered(openPart.value) : [];
  const openCount = openMuscles.filter((m) => picked.includes(m)).length;
  const openAll = openCount === openMuscles.length;
  return (
    <Modal isOpen={isOpen} onClose={close} title={title}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.chips}>
          {BODY_PARTS.map((p) => {
            const muscles = offered(p.value);
            if (muscles.length === 0) return null;
            const single = musclesOfPart(p.value).length === 1;
            const count = muscles.filter((m) => picked.includes(m)).length;
            const active = count > 0;
            return (
              <Pressable
                key={p.value}
                hitSlop={HIT_SLOP_Y}
                accessibilityRole="button"
                accessibilityState={single ? { selected: active } : { expanded: open === p.value, selected: active }}
                testID={`${testID}-part-${p.value}`}
                onPress={() => (single ? onChange(togglePart(picked, p.value, exclude)) : setOpen(open === p.value ? null : p.value))}
                style={[
                  styles.chip,
                  { backgroundColor: active ? c.btnBg : c.surface2, borderColor: open === p.value ? c.text : "transparent" },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? c.onAccent : c.textSub }]}>
                  {!single && active ? `${p.label} · ${count}` : p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {openPart ? (
          <View style={[styles.chips, styles.open, { borderTopColor: c.border }]}>
            <Pressable
              hitSlop={HIT_SLOP_Y}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: openAll ? true : openCount > 0 ? "mixed" : false }}
              testID={`${testID}-all-${openPart.value}`}
              onPress={() => onChange(togglePart(picked, openPart.value, exclude))}
              style={[styles.chip, { backgroundColor: openAll ? c.btnBg : c.surface2, borderColor: "transparent" }]}
            >
              <Text style={[styles.chipText, { color: openAll ? c.onAccent : c.textSub }]}>{`Wszystkie mięśnie: ${openPart.label}`}</Text>
            </Pressable>
            {openMuscles.map((m) => (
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
      </ScrollView>
      <View style={styles.footer}>
        <Button testID={`${testID}-clear`} variant="secondary" style={styles.flex} onPress={() => onChange([])}>
          Wyczyść
        </Button>
        <Button testID={`${testID}-done`} style={styles.flex} onPress={close}>
          Gotowe
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  body: { gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  open: { paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1.5 },
  chipText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21 },
  footer: { flexDirection: "row", gap: 10, marginTop: 16 },
  flex: { flex: 1 },
});
