import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ExerciseRow } from "@/db/repositories";
import { filterExercises, mainPartLabels } from "@/domain/exerciseFilter";
import { bodyPartLabel, bodyParts, exerciseMuscles, exercisePrimaryMuscles, muscleLabel, similarExercises } from "@/domain/muscles";
import { EquipmentBadge } from "@/features/exercises/EquipmentBadge";
import { useExercises } from "@/features/workouts/queries";
import { useDb } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";

/** "Główne" (accent chips) and "Pomocnicze" (neutral chips) detailed muscles of the exercise card (ADR 029, #304). */
export function ExerciseMuscles({ exercise }: { exercise: ExerciseRow }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const main = exercisePrimaryMuscles(exercise);
  const secondary = exerciseMuscles(exercise).filter((m) => !main.includes(m));
  const row = (testID: string, label: string, muscles: string[], accent: boolean) => (
    <View testID={testID} style={styles.chipRow}>
      <Text style={[styles.rowLabel, { color: c.textMuted }]}>
        {label}
        {/* The general body parts first, so a beginner reads "Nogi" before the muscle names. */}
        <Text style={{ color: c.text }}> · {bodyParts(muscles).map(bodyPartLabel).join(", ")}</Text>
      </Text>
      {muscles.map((m) => (
        <Text
          key={m}
          style={[
            styles.chip,
            accent
              ? { color: c.recordText, backgroundColor: c.recordBg, borderColor: c.a1 }
              : { color: c.textSub, backgroundColor: c.surface2, borderColor: c.border },
          ]}
        >
          {muscleLabel(m)}
        </Text>
      ))}
    </View>
  );
  return (
    <View style={styles.muscles}>
      {row("exercise-main-groups", "Główne", main, true)}
      {secondary.length > 0 ? row("exercise-secondary-groups", "Pomocnicze", secondary, false) : null}
    </View>
  );
}

/** One tappable exercise row: name, equipment badge under it, main body parts; opens that exercise. */
function ExerciseRowLink({ e, first, testID }: { e: ExerciseRow; first: boolean; testID: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={e.name}
      testID={testID}
      onPress={() => router.push({ pathname: "/stats-exercise", params: { id: e.id } })}
      style={[styles.row, !first && { borderTopWidth: 1, borderTopColor: c.border }]}
    >
      <View style={styles.name}>
        <Text style={[styles.text, { color: c.text }]}>{e.name}</Text>
        <EquipmentBadge equipment={e.equipment} />
        <View style={styles.tags}>
          {mainPartLabels(e).map((p) => (
            <Text key={p} style={[styles.tag, { color: c.tagText, backgroundColor: c.tagBg, borderRadius: theme.radii.sm }]}>
              {p}
            </Text>
          ))}
        </View>
      </View>
      <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
    </Pressable>
  );
}

/**
 * "Wersje" page: "Inne wersje" (visible exercises of the same family: same movement, other equipment) and
 * "Alternatywy" (other visible exercises on the same main muscles, #304).
 */
export function ExerciseVersions({ exercise }: { exercise: ExerciseRow | null }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { userId } = useDb();
  const all = useExercises();
  const visible = filterExercises(all, { userId, query: "" });
  const familyId = exercise?.familyId;
  const versions = familyId ? visible.filter((e) => e.familyId === familyId && e.id !== exercise.id) : [];
  const alternatives = exercise ? similarExercises(exercise, visible) : [];
  if (versions.length + alternatives.length === 0) {
    return <Text style={[styles.text, styles.none, { color: c.textMuted }]}>Brak innych wersji i alternatyw.</Text>;
  }
  const section = (title: string, subtitle: string, list: ExerciseRow[], prefix: string) =>
    list.length > 0 ? (
      <View style={styles.versions}>
        <Text accessibilityRole="header" style={[styles.heading, display(700), { color: c.text }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: c.textMuted }]}>{subtitle}</Text>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
          {list.map((e, i) => (
            <ExerciseRowLink key={e.id} e={e} first={i === 0} testID={`${prefix}-${e.id}`} />
          ))}
        </View>
      </View>
    ) : null;
  return (
    <View>
      {section("Inne wersje", "Ten sam ruch na innym sprzęcie", versions, "exercise-version")}
      {section("Alternatywy", "Inne ćwiczenia na te same mięśnie", alternatives, "exercise-alternative")}
    </View>
  );
}

const styles = StyleSheet.create({
  muscles: { gap: 8, marginTop: 12 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginRight: 2 },
  chip: {
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
  },
  text: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  none: { textAlign: "center", paddingVertical: 24 },
  versions: { marginBottom: 16 },
  heading: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 24 },
  subtitle: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginBottom: 8 },
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10 },
  name: { flex: 1, gap: 4 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: {
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
});
