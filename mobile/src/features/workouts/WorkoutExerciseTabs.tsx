import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { progressParts, type PlannedItem } from "@/domain/nextExercise";
import { supersetDisplayOrder, supersetLabels } from "@/domain/superset";
import type { WorkoutItem } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useRestOffer, useRestTimer } from "./restTimerStore";

interface Props {
  /** The visible exercises, sorted by `orderInWorkout`. */
  items: WorkoutItem[];
  /** The same exercises with their planned sets. */
  planned: PlannedItem[];
  current: string | null;
  onSelect: (itemId: string) => void;
}

/** Three states, told apart without colour too: a filled number is now, "✓" is done, an empty circle is to do. */
function TabMark({ number, state, done }: { number: string; state: "now" | "done" | "todo"; done: boolean }) {
  const c = useTheme().theme.colors;
  const color = state === "now" ? c.onAccent : state === "done" ? c.a2 : c.textSub;
  const fill = state === "now" ? c.a1 : state === "done" ? c.recordBg : "transparent";
  return (
    <View style={[styles.mark, { backgroundColor: fill, borderColor: state === "todo" ? c.borderMed : fill }]}>
      {done ? <Icon name="check" size={13} strokeWidth={3} color={color} /> : <Text style={[styles.number, tabularNums, { color }]}>{number}</Text>}
    </View>
  );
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
    const sets = pair.map((i) => planned.find((x) => x.key === items[i]!.id)!);
    const count = [sets.reduce((n, x) => n + Math.min(x.sets, x.target), 0), sets.reduce((n, x) => n + x.target, 0)] as const;
    // A pair opens at its first exercise with sets left.
    const target = ids[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? ids[0]!;
    return [{ id: ids[0]!, target, place: position + 1, number: label ? `${position + 1}–${position + 2}` : String(position + 1), count, width: label ? PAIR_TAB : TAB, names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: ids.includes(current ?? "") }];
  });
}

/** The exercises of a workout in progress as tabs (ADR 109, PWA WorkoutExerciseTabs): one is on the screen, a superset pair shares a tab. */
export function WorkoutExerciseTabs({ onSelect, ...rest }: Props) {
  const c = useTheme().theme.colors;
  const row = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  const colorOf = (t: (typeof tabs)[number]) => (t.isCurrent ? c.text : t.part === 1 ? c.textMuted : c.textSub);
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
          accessibilityLabel={`${t.number}. ${t.names.join(" i ")}, ${t.part === 1 ? "zrobione" : `${t.count[0]} z ${t.count[1]} serii`}`}
          testID={`workout-tab-${t.place}`}
          onPress={() => !t.isCurrent && onSelect(t.target)}
          style={[styles.tab, { width: t.width, backgroundColor: t.isCurrent ? c.surface2 : c.surface, borderColor: t.isCurrent ? c.a1 : c.border }]}
        >
          <View style={styles.top}>
            <TabMark number={t.number} state={t.isCurrent ? "now" : t.part === 1 ? "done" : "todo"} done={t.part === 1} />
            <Text style={[styles.number, tabularNums, { color: colorOf(t) }]}>{[t.part === 1 && t.number, t.names.length > 1 && "Superseria"].filter(Boolean).join(" ")}</Text>
            <Text style={[styles.number, styles.count, tabularNums, { color: colorOf(t) }]}>{t.count.join("/")}</Text>
          </View>
          {t.names.map((name, i) => (
            <Text key={i} numberOfLines={t.names.length > 1 ? 2 : 3} style={[styles.name, { color: colorOf(t) }]}>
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

/** Room under the buttons for what floats above the action bar: the rest countdown, or the offer to turn it on. */
const REST_ROOM = 60;
const REST_OFFER_ROOM = 160;

/**
 * Under the exercise, within the thumb's reach: the one before and the one after it, by name (ADR 109). Each keeps its
 * half, so "Następne" never moves; it stands out once the exercise on the screen is done.
 */
export function WorkoutExerciseSteps({ onSelect, ...rest }: Props) {
  const resting = useRestTimer();
  const offered = useRestOffer();
  const c = useTheme().theme.colors;
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  if (at < 0 || tabs.length < 2) return null;
  const step = (next: boolean) => {
    const tab = tabs[next ? at + 1 : at - 1];
    if (!tab) return <View style={styles.half} />;
    const ready = next && tabs[at]!.part === 1 && tab.part < 1;
    const label = next ? "Następne" : "Poprzednie";
    const textAlign = next ? "right" : "left";
    const color = ready ? c.text : c.textSub;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${tab.names.join(" i ")}${tab.part === 1 ? ", zrobione" : ""}`}
        testID={next ? "workout-next" : "workout-prev"}
        onPress={() => onSelect(tab.target)}
        style={({ pressed }) => [
          styles.half,
          styles.step,
          { flexDirection: next ? "row-reverse" : "row", borderColor: ready ? c.a1 : c.borderMed, backgroundColor: ready ? c.surface2 : "transparent", transform: [{ scale: pressed ? 0.98 : 1 }] },
        ]}
      >
        <Icon name={next ? "chevronRight" : "chevronLeft"} size={18} strokeWidth={2.5} color={color} />
        <View style={styles.stepTexts}>
          <View style={[styles.top, next && styles.end]}>
            <Text style={[styles.stepLabel, { color: c.textMuted }]}>{label}</Text>
            {tab.part === 1 ? <TabMark number={tab.number} state="done" done /> : null}
          </View>
          {tab.names.map((name, i) => (
            <Text key={i} numberOfLines={2} style={[styles.stepName, { color, textAlign }]}>
              {name}
            </Text>
          ))}
        </View>
      </Pressable>
    );
  };
  return (
    <View testID="workout-steps" style={[styles.steps, { marginBottom: resting ? REST_ROOM : offered ? REST_OFFER_ROOM : 0 }]}>
      {step(false)}
      {step(true)}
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
  top: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "stretch" },
  number: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  count: { marginLeft: "auto" },
  mark: { minWidth: 22, height: 22, borderRadius: 11, borderWidth: 1.5, paddingHorizontal: 3, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 17 },
  track: { height: 4, borderRadius: 2, overflow: "hidden", marginTop: "auto" },
  steps: { flexDirection: "row", gap: 8, marginTop: 12 },
  half: { flex: 1, minWidth: 0 },
  step: { minHeight: 64, alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  stepTexts: { flex: 1, minWidth: 0, gap: 2 },
  end: { justifyContent: "flex-end" },
  stepLabel: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  stepName: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 18 },
  fill: { height: 4, borderRadius: 2 },
});
