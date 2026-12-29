import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { exercisesWord, fmtDuration } from "@/domain/formatters";
import { bodyPartLabel } from "@/domain/muscles";
import { dayTitle, lastDoneDate, recommendedDayId, startDays, type PlanGroup } from "@/domain/planDays";
import { planMuscles } from "@/domain/planList";
import { daySeconds, userPace } from "@/domain/planTime";
import type { Workout, WorkoutPlan } from "@/domain/types";
import { mainWorkouts, trainedToday } from "@/domain/workoutDates";
import { loadProgressionSettings } from "@/features/settings/progressionStore";
import { cardShape, fonts, pwaBarlow, tabularNums, typeScale, useTheme } from "@/theme";
import { Button, Icon, tourTarget } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

interface Props {
  /** The active plan (ADR 067). */
  group: PlanGroup<WorkoutPlan>;
  workouts: Workout[];
  disabled?: boolean;
  /** Start buttons get `<prefix>-<plan id>`. */
  testIDPrefix: string;
  onStart: (plan: WorkoutPlan) => void;
}

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
/** The small line may wrap on a narrow phone, but only between its parts. */
const unbroken = (text: string) => text.replace(/ /g, "\u00a0");

/**
 * The active plan as a start (ADR 076, PWA TodayPlan), the same on Start and in "Nowy trening": the day whose turn it is
 * with one big button, the plan's other days as quiet rows under it (extra days last, ADR 070).
 */
export function TodayPlan({ group, workouts, disabled = false, testIDPrefix, onStart }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const todayId = useMemo(() => recommendedDayId(group.days, workouts), [group, workouts]);
  const days = startDays(group.days);
  const today = days.find((d) => d.id === todayId);
  const others = days.filter((d) => d !== today);
  const lastDone = today ? lastDoneDate(today.id, workouts) : null;
  const pace = useMemo(() => userPace(workouts), [workouts]);
  const seconds = today ? daySeconds(today.items, loadProgressionSettings(), pace) : 0;
  const parts = today ? planMuscles(today, 4) : [];
  return (
    <View style={styles.root}>
      {today ? (
        <View testID="today-plan" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.a1 }]}>
          <View>
            <Text style={[styles.label, { color: c.a1 }]}>{trainedToday(mainWorkouts(workouts, group.days)) ? "Następny" : "Dziś"}</Text>
            <Text numberOfLines={2} style={[styles.title, display(800, true), { color: c.text }]}>
              {dayTitle(today)}
            </Text>
            <Text style={[styles.meta, tabularNums, { color: c.textMuted }]}>
              {[
                group.programId === null ? null : group.name,
                unbroken(`${today.items.length} ${exercisesWord(today.items.length)}`),
                seconds > 0 && unbroken(`ok. ${fmtDuration(seconds)}`),
                lastDone && unbroken(`ostatnio ${dayMonth(lastDone)}`),
              ].filter(Boolean).join(" · ")}
            </Text>
            {parts.length > 0 ? (
              <View style={styles.tags}>
                {parts.map((p) => (
                  <Text key={p} style={[styles.tag, { color: c.textSub, backgroundColor: c.surface2, borderColor: c.border }]}>
                    {bodyPartLabel(p)}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
          <View {...tourTarget("start")}>
            <Button size="lg" fullWidth disabled={disabled} testID={`${testIDPrefix}-${today.id}`} onPress={() => onStart(today)}>
              Rozpocznij trening
            </Button>
          </View>
        </View>
      ) : null}
      {others.length > 0 ? (
        <View testID="other-days" style={styles.others}>
          <Text style={[styles.label, { color: c.textSub }]}>{today ? "Inny dzień planu" : group.name}</Text>
          {others.map((day) => (
            <Pressable
              key={day.id}
              accessibilityRole="button"
              testID={`${testIDPrefix}-${day.id}`}
              disabled={disabled}
              onPress={() => onStart(day)}
              style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.surface3 : c.surface2, borderColor: c.border, opacity: disabled ? 0.5 : 1 }]}
            >
              <Text numberOfLines={1} style={[styles.rowTitle, { color: c.text }]}>
                {dayTitle(day)}
              </Text>
              {day.dayOptional ? (
                <Text testID={`home-extra-${day.id}`} style={[styles.chip, { color: c.textMuted, borderColor: c.borderMed }]}>
                  Dodatkowy
                </Text>
              ) : null}
              <Text style={[styles.count, tabularNums, { color: c.textMuted }]}>{day.items.length} ćw.</Text>
              <View style={styles.arrow}>
                <Icon name="chevronDown" size={14} strokeWidth={2.5} color={c.textMuted} />
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  title: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 28 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginTop: 4 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 8 },
  tag: { fontFamily: fonts.dmSans[500], fontSize: typeScale.label, lineHeight: 18, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, overflow: "hidden" },
  others: { gap: 8, marginTop: 4 },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  rowTitle: { flex: 1, minWidth: 0, fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  chip: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  count: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  arrow: { transform: [{ rotate: "-90deg" }] },
});
