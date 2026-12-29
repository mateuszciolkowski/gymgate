import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { progressParts, type PlannedItem } from "@/domain/nextExercise";
import { supersetDisplayOrder, supersetLabels } from "@/domain/superset";
import type { WorkoutItem } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { Enter } from "@/ui/motion";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useCustomTimer } from "./customTimerStore";
import { useRestOffer, useRestTimer } from "./restTimerStore";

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
    const sets = pair.map((i) => planned.find((x) => x.key === items[i]!.id)!);
    const count = [sets.reduce((n, x) => n + Math.min(x.sets, x.target), 0), sets.reduce((n, x) => n + x.target, 0)] as const;
    const dashes = sets.map((x) => Array.from({ length: x.target }, (_, n) => n < x.sets));
    // A pair opens at its first exercise with sets left.
    const target = ids[pair.findIndex((_, i) => parts[position + i]! < 1)] ?? ids[0]!;
    return [{ id: ids[0]!, target, place: position + 1, number: label ? `${position + 1}-${position + 2}` : String(position + 1), count, dashes, width: label ? PAIR_TAB : TAB, names: pair.map((i) => items[i]!.exercise.name), part, isCurrent: ids.includes(current ?? "") }];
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
          style={[styles.tab, { width: t.width, backgroundColor: t.isCurrent ? c.surface : "transparent", borderColor: t.isCurrent ? c.a1 : c.border }]}
        >
          <View style={styles.top}>
            <Text style={[styles.number, tabularNums, { color: t.isCurrent ? c.a2 : colorOf(t) }]}>
              {t.number}
              {t.names.length > 1 ? " Superseria" : ""}
            </Text>
            {/* Plays when the exercise gets done, not when the screen opens (#613). */}
            <Enter from={{ scale: 0.1 }} ms={340} fade={90} delay={140} spring play={false} replay={t.part === 1}>
              {t.part === 1 ? <Icon name="check" size={13} strokeWidth={3} color={c.a2} /> : null}
            </Enter>
          </View>
          {t.names.map((name, i) => (
            <Text key={i} numberOfLines={t.names.length > 1 ? 2 : 3} style={[styles.name, { color: colorOf(t) }]}>
              {name}
            </Text>
          ))}
          {/* One dash per planned set. */}
          <View testID="workout-progress-part" style={styles.dashes}>
            {t.dashes.map((done, i) => (
              <View key={i} style={styles.dashGroup}>
                {done.map((d, n) => (
                  <View key={n} style={[styles.dash, { backgroundColor: c.surface3 }]}>
                    <Enter from={{ scaleX: 0 }} ms={260} fade={0} play={false} replay={d} style={[styles.dashDone, d && { backgroundColor: c.a1 }]} />
                  </View>
                ))}
              </View>
            ))}
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Room under the exercise for what floats above the action bar: a countdown (rest and timer, one above the other), or the offer to turn the rest on. */
const CHIP_ROOM = 60;
const REST_OFFER_ROOM = 160;

/**
 * Under the exercise, within the thumb's reach: the one before and the one after it, by name (ADR 109). Each keeps its
 * half, so "Następne" never moves; it stands out once the exercise on the screen is done.
 */
export function WorkoutExerciseSteps({ onSelect, ...rest }: Props) {
  const resting = useRestTimer();
  const offered = useRestOffer();
  const timer = useCustomTimer();
  const room = (resting ? CHIP_ROOM : offered ? REST_OFFER_ROOM : 0) + (timer ? CHIP_ROOM : 0);
  const c = useTheme().theme.colors;
  const tabs = tabsOf(rest);
  const at = tabs.findIndex((t) => t.isCurrent);
  if (at < 0 || tabs.length < 2) return <View style={{ height: room }} />;
  const step = (next: boolean) => {
    const tab = tabs[next ? at + 1 : at - 1];
    if (!tab) return <View style={styles.half} />;
    const ready = next && tabs[at]!.part === 1 && tab.part < 1;
    const label = next ? "Następne" : "Poprzednie";
    const textAlign = next ? "right" : "left";
    const color = ready ? c.text : c.textSub;
    return (
      <Enter from={{ x: ready ? 28 : 0 }} ms={340} fade={0} spring play={false} replay={ready} style={styles.half}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${tab.names.join(" i ")}${tab.part === 1 ? ", zrobione" : ""}`}
        testID={next ? "workout-next" : "workout-prev"}
        onPress={() => onSelect(tab.target)}
        style={({ pressed }) => [
          styles.step,
          { flexDirection: next ? "row-reverse" : "row", borderColor: ready ? c.a1 : c.borderMed, backgroundColor: ready ? c.surface2 : "transparent", transform: [{ scale: pressed ? 0.98 : 1 }] },
        ]}
      >
        <Icon name={next ? "chevronRight" : "chevronLeft"} size={18} strokeWidth={2.5} color={color} />
        <View style={styles.stepTexts}>
          <View style={[styles.top, next && styles.end]}>
            <Text style={[styles.stepLabel, { color: c.textMuted }]}>{label}</Text>
            {tab.part === 1 ? <Icon name="check" size={13} strokeWidth={3} color={c.a2} /> : null}
          </View>
          {tab.names.map((name, i) => (
            <Text key={i} numberOfLines={2} style={[styles.stepName, { color, textAlign }]}>
              {name}
            </Text>
          ))}
        </View>
      </Pressable>
      </Enter>
    );
  };
  return (
    <View testID="workout-steps" style={[styles.steps, { marginBottom: room }]}>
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
  name: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 17 },
  dashes: { flexDirection: "row", gap: 8, marginTop: "auto", paddingTop: 4 },
  dashGroup: { flex: 1, flexDirection: "row", gap: 3 },
  dash: { flex: 1, height: 3, borderRadius: 2, overflow: "hidden" },
  dashDone: { flex: 1, borderRadius: 2 },
  steps: { flexDirection: "row", gap: 8, marginTop: 12 },
  half: { flex: 1, minWidth: 0 },
  step: { minHeight: 64, alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  stepTexts: { flex: 1, minWidth: 0, gap: 2 },
  end: { justifyContent: "flex-end" },
  stepLabel: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  stepName: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 18 },
});
