import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { exercisesWord, fmtDuration } from "@/domain/formatters";
import { dayTitle, lastDoneDate, otherDays, recommendedDayId, type PlanGroup } from "@/domain/planDays";
import { daySeconds, userPace } from "@/domain/planTime";
import type { Workout, WorkoutPlan } from "@/domain/types";
import { mainWorkouts, trainedToday } from "@/domain/workoutDates";
import { loadProgressionSettings } from "@/features/settings/progressionStore";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, tourTarget } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";
import { ScaledText as Text } from "@/ui/ScaledText";
import { StartRow } from "./OtherWorkouts";
import { PhotoStrip } from "./PhotoStrip";
import { useExercises } from "./queries";

interface Props {
  /** The active plan (ADR 067). */
  group: PlanGroup<WorkoutPlan>;
  workouts: Workout[];
  disabled?: boolean;
  /** Above the day's name instead of "Dzisiejszy trening". */
  label?: string;
  /** Start shows only today's day; the others open from a line under the button (ADR 172). */
  onOthers?: () => void;
  /** Start buttons get `<prefix>-<plan id>`. */
  testIDPrefix: string;
  onStart: (plan: WorkoutPlan) => void;
}

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
/** Under the name of another day: what is in it and when it was done last. */
const dayNote = (day: WorkoutPlan, workouts: Workout[]) => {
  const last = lastDoneDate(day.id, workouts);
  return [
    day.dayOptional && "dodatkowy",
    `${day.items.length} ${exercisesWord(day.items.length)}`,
    last && `ostatnio ${new Date(last).toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}`,
  ].filter(Boolean).join(", ");
};
/** The small line may wrap on a narrow phone, but only between its parts. */
const unbroken = (text: string) => text.replace(/ /g, "\u00a0");

/**
 * The active plan as a start (ADR 076, PWA TodayPlan), the same on Start and in "Nowy trening": the day whose turn it is
 * with one big button and its exercises in pictures (ADR 141), the plan's other days as quiet rows under it (extra days last, ADR 070).
 */
export function TodayPlan({ group, workouts, disabled = false, label, onOthers, testIDPrefix, onStart }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const todayId = useMemo(() => recommendedDayId(group.days, workouts), [group, workouts]);
  const today = group.days.find((d) => d.id === todayId);
  const lastDone = today ? lastDoneDate(today.id, workouts) : null;
  const pace = useMemo(() => userPace(workouts), [workouts]);
  const seconds = today ? daySeconds(today.items, loadProgressionSettings(), pace) : 0;
  const exercises = useExercises();
  return (
    <View style={styles.root}>
      {today ? (
        <View testID="today-plan" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.a1 }]}>
          <View>
            <Text style={[styles.label, { color: c.a1 }]}>{label ?? (trainedToday(mainWorkouts(workouts, group.days)) ? "Następny trening" : "Dzisiejszy trening")}</Text>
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
          </View>
          <PhotoStrip exercises={today.items.map((i) => exercises.find((e) => e.id === i.exerciseId)).filter((e) => e !== undefined)} total={today.items.length} />
          <View {...tourTarget("start")}>
            <Button size="lg" fullWidth disabled={disabled} testID={`${testIDPrefix}-${today.id}`} onPress={() => onStart(today)}>
              Rozpocznij trening
            </Button>
          </View>
          {onOthers && otherDays(group, workouts).length > 0 ? (
            <Pressable accessibilityRole="button" testID="open-days" hitSlop={HIT_SLOP_Y} onPress={onOthers} style={styles.open}>
              <Text style={[styles.openText, { color: c.textSub }]}>Inny dzień planu</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {onOthers && today ? null : <OtherDays group={group} workouts={workouts} title={today ? "Inny dzień planu" : group.name} disabled={disabled} testIDPrefix={testIDPrefix} onStart={onStart} />}
    </View>
  );
}

/** The plan's days whose turn it is not (extra days last, ADR 070): each starts with one tap. */
export function OtherDays({ group, workouts, title, disabled = false, testIDPrefix, onStart }: Omit<Props, "label" | "onOthers"> & { title?: string }) {
  const c = useTheme().theme.colors;
  const others = otherDays(group, workouts);
  if (others.length === 0) return null;
  return (
    <View testID="other-days" style={styles.others}>
      {title ? <Text style={[styles.label, { color: c.textSub }]}>{title}</Text> : null}
      {others.map((day) => (
        <StartRow key={day.id} testID={`${testIDPrefix}-${day.id}`} label={dayTitle(day)} subLabel={dayNote(day, workouts)} disabled={disabled} onPress={() => onStart(day)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  title: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 28 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginTop: 4 },
  open: { minHeight: 32, alignSelf: "center", paddingHorizontal: 12, justifyContent: "center" },
  openText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  others: { gap: 8, marginTop: 4 },
});
