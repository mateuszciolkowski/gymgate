import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { progressParts, type PlannedItem } from "@/domain/nextExercise";
import { supersetDisplayOrder, supersetLabels } from "@/domain/superset";
import type { WorkoutItem } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

interface Props {
  /** The visible exercises, sorted by `orderInWorkout`. */
  items: WorkoutItem[];
  /** The same exercises with their planned sets. */
  planned: PlannedItem[];
  current: string | null;
  onSelect: (itemId: string) => void;
}

/** One tab per exercise in display order, a superset pair shares one. */
function tabsOf({ items, planned, current }: Omit<Props, "onSelect">) {
  const labels = supersetLabels(items);
  const parts = progressParts(planned);
  const order = supersetDisplayOrder(items);
  return order.flatMap((index, position) => {
    const label = labels[index];
    if (label?.endsWith("2")) return []; // in the tab of its pair
    const pair = label ? [index, order[position + 1]!] : [index];
    const ids = pair.map((i) => items[i]!.id);
    const part = pair.reduce((sum, _, i) => sum + parts[position + i]!, 0) / pair.length;
    // A pair opens at its first exercise with sets left.
    const target = ids[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? ids[0]!;
    return [{ id: ids[0]!, target, place: position + 1, number: label ? `${position + 1}–${position + 2} Superseria` : String(position + 1), width: label ? PAIR_TAB : TAB, names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: ids.includes(current ?? "") }];
  });
}

/** The exercises of a workout in progress as tabs (ADR 109, PWA WorkoutExerciseTabs): one is on the screen, a superset pair shares a tab. */
export function WorkoutExerciseTabs({ onSelect, ...rest }: Props) {
  const c = useTheme().theme.colors;
  const row = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  const left = tabs.slice(0, Math.max(0, at)).reduce((x, t) => x + t.width + GAP, EDGE);
  useEffect(() => {
    if (width > 0 && at >= 0) row.current?.scrollTo({ x: Math.max(0, left - (width - tabs[at]!.width) / 2), animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, left, width]);
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel="Ćwiczenia w treningu"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.root}
      contentContainerStyle={styles.row}
    >
      {tabs.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: t.isCurrent }}
          accessibilityLabel={`${t.number}. ${t.names.join(" i ")}${t.part === 1 ? ", zrobione" : ""}`}
          testID={`workout-tab-${t.place}`}
          onPress={() => !t.isCurrent && onSelect(t.target)}
          style={[styles.tab, { width: t.width, backgroundColor: c.surface, borderColor: t.isCurrent ? c.a1 : c.border }]}
        >
          <View style={styles.top}>
            <Text style={[styles.number, tabularNums, { color: t.isCurrent ? c.text : c.textSub }]}>{t.number}</Text>
            {t.part === 1 ? <Icon name="check" size={13} strokeWidth={3} color={c.a2} /> : null}
          </View>
          {t.names.map((name, i) => (
            <Text key={i} numberOfLines={t.names.length > 1 ? 2 : 3} style={[styles.name, { color: t.isCurrent ? c.text : c.textSub }]}>
              {name}
            </Text>
          ))}
          <View style={[styles.track, { backgroundColor: c.surface3 }]}>
            <View testID="workout-progress-part" style={[styles.fill, { width: `${t.part * 100}%`, backgroundColor: c.a1 }]} />
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Under the exercise, within the thumb's reach: the one before and the one after it, by name (ADR 109). */
export function WorkoutExerciseSteps({ onSelect, ...rest }: Props) {
  const c = useTheme().theme.colors;
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  if (at < 0 || tabs.length < 2) return null;
  const steps = [
    { id: "prev", label: "‹ Poprzednie", tab: tabs[at - 1], align: "left" },
    { id: "next", label: "Następne ›", tab: tabs[at + 1], align: "right" },
  ] as const;
  return (
    <View style={styles.steps}>
      {steps.map(({ id, label, tab, align }) =>
        tab ? (
          <Pressable key={id} accessibilityRole="button" testID={`workout-${id}`} onPress={() => onSelect(tab.target)} style={[styles.step, { borderColor: c.borderMed }]}>
            <Text style={[styles.stepLabel, { color: c.textMuted, textAlign: align }]}>{label}</Text>
            <Text numberOfLines={1} style={[styles.stepName, { color: c.textSub, textAlign: align }]}>
              {tab.names.join(" + ")}
            </Text>
          </Pressable>
        ) : null,
      )}
    </View>
  );
}

const TAB = 132;
/** A superset: room for "4–5 Superseria" and "✓". */
const PAIR_TAB = 168;
const GAP = 8;
/** The side padding of the workout screen: the row runs to both edges. */
const EDGE = 16;

const styles = StyleSheet.create({
  root: { marginHorizontal: -EDGE, marginBottom: 12, flexGrow: 0 },
  row: { gap: GAP, paddingHorizontal: EDGE },
  tab: { minHeight: 78, gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5 },
  top: { flexDirection: "row", alignItems: "center", gap: 6 },
  number: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  name: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 17 },
  track: { height: 4, borderRadius: 2, overflow: "hidden", marginTop: "auto" },
  steps: { flexDirection: "row", gap: 8, marginTop: 12 },
  step: { flex: 1, minWidth: 0, minHeight: 56, justifyContent: "center", gap: 2, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  stepLabel: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  stepName: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 19 },
  fill: { height: 4, borderRadius: 2 },
});
