import { Pressable, StyleSheet, Text, View } from "react-native";
import type { WorkoutPlan } from "@/domain/types";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Icon } from "@/ui";

interface OtherWorkoutsProps {
  /** From `otherWorkouts`. */
  rows: { day: WorkoutPlan; name: string; sub: string }[];
  disabled?: boolean;
  /** Row test ids are `<prefix>-<plan id>`, as in TodayPlan. */
  testIDPrefix: string;
  onStart: (plan: WorkoutPlan) => void;
}

/** "Inne treningi" (ADR 125): the quiet rows under the active plan in "Nowy trening". Nothing without such plans. */
export function OtherWorkouts({ rows, disabled = false, testIDPrefix, onStart }: OtherWorkoutsProps) {
  const { theme } = useTheme();
  if (rows.length === 0) return null;
  return (
    <View testID="other-workouts" style={styles.rows}>
      <Text style={[styles.heading, { color: theme.colors.textSub }]}>Inne treningi</Text>
      {rows.map(({ day, name, sub }) => (
        <StartRow key={day.id} testID={`${testIDPrefix}-${day.id}`} label={name} subLabel={sub || undefined} detail={`${day.items.length} ćw.`} disabled={disabled} onPress={() => onStart(day)} />
      ))}
    </View>
  );
}

/** "Luźny trening" (ADR 129): the user's plans outside the weekly goal in a card of their own on Start, also after today's workout. */
export function ExtraWorkouts({ rows, testIDPrefix, onStart }: OtherWorkoutsProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  if (rows.length === 0) return null;
  return (
    <View testID="extra-workouts" style={[styles.extra, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text accessibilityRole="header" style={[styles.extraTitle, display(800, true), { color: c.text }]}>Luźny trening</Text>
      <Text style={[styles.extraNote, { color: c.textMuted }]}>Wybierz, na co masz dziś ochotę</Text>
      <View style={styles.rows}>
        {rows.map(({ day, name, sub }) => (
          <StartRow key={day.id} testID={`${testIDPrefix}-${day.id}`} label={name} subLabel={sub || undefined} detail={`${day.items.length} ćw.`} disabled={false} onPress={() => onStart(day)} />
        ))}
      </View>
    </View>
  );
}

interface StartRowProps {
  testID: string;
  label: string;
  subLabel?: string;
  detail?: string;
  favorite?: boolean;
  disabled: boolean;
  onPress: () => void;
}

/** A plan that starts with one tap. */
export function StartRow({ testID, label, subLabel, detail, favorite, disabled, onPress }: StartRowProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.surface3 : c.surface2, borderColor: c.border, opacity: disabled ? 0.5 : 1 }]}
    >
      {favorite ? <Text accessibilityLabel="Ulubiony" style={{ color: c.a1 }}>★</Text> : null}
      <View style={styles.flex}>
        <Text style={[styles.rowLabel, { color: c.text }]}>{label}</Text>
        {subLabel ? <Text style={[styles.rowDetail, { color: c.textMuted }]}>{subLabel}</Text> : null}
      </View>
      {detail ? <Text style={[styles.rowDetail, { color: c.textMuted }]}>{detail}</Text> : null}
      <View style={styles.rowArrow}>
        <Icon name="chevronDown" size={14} strokeWidth={2.5} color={c.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  extra: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 24 },
  extraTitle: { fontFamily: pwaBarlow[800], fontSize: 18, lineHeight: 23 },
  extraNote: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginTop: 2, marginBottom: 12 },
  flex: { flex: 1 },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  rowDetail: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  rowArrow: { transform: [{ rotate: "-90deg" }] },
});
