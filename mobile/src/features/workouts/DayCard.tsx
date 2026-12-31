import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { FIRST_WORKOUTS, gainText, lastMonth, linePath, type DayCard as Card, type ProgressLine } from "@/domain/dayCard";
import { weightText, type WeightUnit } from "@/domain/weightUnit";
import { localDayString, parseDay } from "@/domain/workoutDates";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "@/ui/touch";
import { Segments } from "@/ui/Segments";
import { LiftedFact } from "./LiftedFact";

const [WIDTH, HEIGHT, PAD] = [320, 84, 6];

const day = (iso: string) => parseDay(localDayString(new Date(iso))).toLocaleDateString("pl-PL", { day: "numeric", month: "long" });

/** One growing exercise as a line, with a step to the next one. */
function Progress({ lines, now, unit, onOpenExercise }: { lines: ProgressLine[]; now: Date; unit: WeightUnit; onOpenExercise: (id: string) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [at, setAt] = useState(0);
  const [period, setPeriod] = useState<"all" | "month">("all");
  const all = lines[at % lines.length]!;
  const month = lastMonth(all, now);
  const line = period === "month" && month ? month : all;
  const { path, end } = linePath(line, WIDTH, HEIGHT, PAD);
  const [first, last] = [line.points[0]!, line.points.at(-1)!];
  return (
    <View testID="day-card" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.label, { color: c.textSub }]}>{all.name}</Text>
      <Text style={[styles.value, display(800, true), tabularNums, { color: c.a2 }]}>{gainText(line, unit)}</Text>
      <Text style={[styles.note, { color: c.textMuted }]}>{line === all ? `od pierwszego treningu, ${day(first.date)}` : "w ostatnim miesiącu"}</Text>
      <Svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={styles.chart}>
        <Path d={`${path}L${end.x} ${HEIGHT}L${PAD} ${HEIGHT}Z`} fill={c.a1} opacity={0.14} />
        <Path d={path} fill="none" stroke={c.a1} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={end.x} cy={end.y} r={5} fill={c.a1} />
      </Svg>
      <View style={styles.ends}>
        <Text style={[styles.end, tabularNums, { color: c.textMuted }]}>{weightText(first.kg, unit)}</Text>
        <Text style={[styles.end, styles.endLast, tabularNums, { color: c.text }]}>{weightText(last.kg, unit)}</Text>
      </View>
      {month ? (
        <View style={styles.period}>
          <Segments quiet testID="day-card-period" value={period} onChange={setPeriod} options={[{ id: "all", label: "Od początku" }, { id: "month", label: "Ostatni miesiąc" }]} />
        </View>
      ) : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" testID="day-card-history" hitSlop={HIT_SLOP_Y} style={styles.action} onPress={() => onOpenExercise(all.exerciseId)}>
          <Text style={[styles.actionText, { color: c.a2 }]}>Zobacz historię</Text>
        </Pressable>
        {lines.length > 1 ? (
          <Pressable accessibilityRole="button" testID="day-card-next" hitSlop={HIT_SLOP_Y} style={styles.action} onPress={() => setAt(at + 1)}>
            <Text style={[styles.actionText, { color: c.a2 }]}>Następne ćwiczenie</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** The card of the day under today's workout (ADR 172, PWA DayCard): always one, picked by `dayCard`. */
export function DayCard({ card, now, unit, onOpenExercise, onOpenStats }: { card: Card; now: Date; unit: WeightUnit; onOpenExercise: (id: string) => void; onOpenStats: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  if (card.kind === "progress") return <Progress lines={card.lines} now={now} unit={unit} onOpenExercise={onOpenExercise} />;
  if (card.kind === "fact") return <LiftedFact fact={card.fact} unit={unit} />;
  if (card.kind === "first")
    return (
      <View testID="day-card" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.firstTitle, { color: c.text }]}>Tu zobaczysz swój postęp</Text>
        <Text style={[styles.note, { color: c.textMuted }]}>Po trzech treningach, na razie {card.done} z {FIRST_WORKOUTS}</Text>
        <View style={styles.bars}>
          {Array.from({ length: FIRST_WORKOUTS }, (_, i) => <View key={i} style={[styles.bar, { backgroundColor: i < card.done ? c.a1 : c.surface3 }]} />)}
        </View>
      </View>
    );
  if (card.kind === "dip")
    // Stands out from the cards, but is not an error (ADR 088, 096).
    return (
      <View testID="dip-note" style={[styles.card, { backgroundColor: c.surface2, borderColor: c.borderStrong }]}>
        <Text style={[styles.dipTitle, { color: c.text }]}>{card.title}</Text>
        <Text style={[styles.note, { color: c.text }]}>{card.detail}</Text>
      </View>
    );
  const record = card.kind === "record";
  return (
    <Pressable
      accessibilityRole="button"
      testID="day-card"
      onPress={() => (card.kind === "stat" ? onOpenStats() : onOpenExercise(card.exerciseId))}
      style={({ pressed }) => [styles.card, cardShape(theme), { backgroundColor: record ? c.medalBg : c.surface, borderColor: record ? c.medal : c.border, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
    >
      <Text style={[styles.label, { color: record ? c.medal : c.textSub }]}>{card.label}</Text>
      <Text style={[styles.value, display(800, true), tabularNums, { color: record ? c.medal : c.a2 }]}>{card.value}</Text>
      <Text style={[styles.note, tabularNums, { color: record ? c.text : c.textMuted }]}>{card.note}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 20 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  value: { fontFamily: pwaBarlow[800], fontSize: 28, lineHeight: 35 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
  firstTitle: { fontFamily: fonts.dmSans[700], fontSize: 17, lineHeight: 24 },
  dipTitle: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
  bars: { flexDirection: "row", gap: 6, marginTop: 12 },
  bar: { flex: 1, height: 8, borderRadius: 4 },
  chart: { width: "100%", aspectRatio: WIDTH / HEIGHT, marginTop: 8 },
  ends: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  end: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  endLast: { fontFamily: fonts.dmSans[700] },
  period: { marginTop: 12 },
  actions: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginTop: 8 },
  action: { minHeight: 36, justifyContent: "center" },
  actionText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
});
