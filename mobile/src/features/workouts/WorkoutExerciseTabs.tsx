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

/** The exercises of a workout in progress as tabs (ADR 109, PWA WorkoutExerciseTabs): one is on the screen, a superset pair shares a tab. */
export function WorkoutExerciseTabs({ items, planned, current, onSelect }: Props) {
  const c = useTheme().theme.colors;
  const row = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const labels = supersetLabels(items);
  const parts = progressParts(planned);
  const order = supersetDisplayOrder(items);
  const tabs = order.flatMap((index, position) => {
    const label = labels[index];
    if (label?.endsWith("2")) return []; // in the tab of its pair
    const pair = label ? [index, order[position + 1]!] : [index];
    const ids = pair.map((i) => items[i]!.id);
    const part = pair.reduce((sum, _, i) => sum + parts[position + i]!, 0) / pair.length;
    // A pair opens at its first exercise with sets left.
    const target = ids[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? ids[0]!;
    return [{ id: ids[0]!, target, number: label?.[0] ?? String(position + 1), names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: ids.includes(current ?? "") }];
  });
  const at = tabs.findIndex((t) => t.isCurrent);
  useEffect(() => {
    if (width > 0 && at >= 0) row.current?.scrollTo({ x: Math.max(0, EDGE + at * (TAB + GAP) - (width - TAB) / 2), animated: true });
  }, [at, tabs.length, width]);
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
          testID={`workout-tab-${t.number}`}
          onPress={() => !t.isCurrent && onSelect(t.target)}
          style={[styles.tab, { backgroundColor: c.surface, borderColor: t.isCurrent ? c.a1 : c.border }]}
        >
          <View style={styles.top}>
            <Text style={[styles.number, tabularNums, { color: t.isCurrent ? c.text : c.textSub }]}>{t.number}</Text>
            {t.part === 1 ? <Icon name="check" size={13} strokeWidth={3} color={c.a2} /> : null}
          </View>
          {t.names.map((name, i) => (
            <Text key={i} numberOfLines={t.names.length > 1 ? 1 : 2} style={[styles.name, { color: t.isCurrent ? c.text : c.textSub }]}>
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

const TAB = 116;
const GAP = 8;
/** The side padding of the workout screen: the row runs to both edges. */
const EDGE = 16;

const styles = StyleSheet.create({
  root: { marginHorizontal: -EDGE, marginBottom: 12, flexGrow: 0 },
  row: { gap: GAP, paddingHorizontal: EDGE },
  tab: { width: TAB, minHeight: 78, gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, borderWidth: 1.5 },
  top: { flexDirection: "row", alignItems: "center", gap: 6 },
  number: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  name: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 17 },
  track: { height: 4, borderRadius: 2, overflow: "hidden", marginTop: "auto" },
  fill: { height: 4, borderRadius: 2 },
});
