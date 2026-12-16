import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ExerciseRow } from "@/db/repositories";
import { filterExercises } from "@/domain/exerciseFilter";
import { bodyPartLabel, bodyParts, bodyPartOf, exerciseMuscles, exercisePrimaryMuscles, muscleLabel } from "@/domain/muscles";
import { EquipmentBadge } from "@/features/exercises/EquipmentBadge";
import { useExercises } from "@/features/workouts/queries";
import { useDb } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

/** Body parts for a beginner, the detailed muscles behind "Szczegóły" (ADR 029, #304). */
export function ExerciseMuscles({ exercise }: { exercise: ExerciseRow }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [details, setDetails] = useState(false);
  const all = exerciseMuscles(exercise);
  const main = exercisePrimaryMuscles(exercise);
  const mainParts = bodyParts(main);
  const secondaryParts = bodyParts(all.filter((m) => !main.includes(m))).filter((p) => !mainParts.includes(p));
  const line = [styles.text, { color: c.text }];
  return (
    <View>
      <Text testID="exercise-main-groups" style={line}>
        <Text style={{ color: c.textMuted }}>Główne: </Text>
        {mainParts.map(bodyPartLabel).join(", ")}
      </Text>
      {secondaryParts.length > 0 ? (
        <Text testID="exercise-secondary-groups" style={line}>
          <Text style={{ color: c.textMuted }}>Pomocnicze: </Text>
          {secondaryParts.map(bodyPartLabel).join(", ")}
        </Text>
      ) : null}
      {details
        ? bodyParts(all).map((p) => (
            <Text key={p} testID={`exercise-muscles-${p}`} style={[line, styles.detail]}>
              <Text style={{ color: c.textMuted }}>{bodyPartLabel(p)}: </Text>
              {all
                .filter((m) => bodyPartOf(m) === p)
                .map((m) => (main.includes(m) ? `${muscleLabel(m)} (główny)` : muscleLabel(m)))
                .join(", ")}
            </Text>
          ))
        : null}
      <Pressable hitSlop={HIT_SLOP_Y} accessibilityRole="button" testID="exercise-muscles-toggle" onPress={() => setDetails((d) => !d)}>
        <Text style={[styles.text, styles.toggle, { color: c.a2 }]}>{details ? "Mniej" : "Szczegóły"}</Text>
      </Pressable>
    </View>
  );
}

/** "Inne wersje": visible exercises of the same family (same movement, other equipment); nothing when there are none. */
export function ExerciseVersions({ exercise }: { exercise: ExerciseRow }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { userId } = useDb();
  const all = useExercises();
  const familyId = exercise.familyId;
  const versions = familyId
    ? filterExercises(all, { userId, query: "" }).filter((e) => e.familyId === familyId && e.id !== exercise.id)
    : [];
  if (versions.length === 0) return null;
  return (
    <View style={styles.versions}>
      <Text accessibilityRole="header" style={[styles.heading, { color: c.text }]}>Inne wersje</Text>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
        {versions.map((e, i) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={e.name}
            testID={`exercise-version-${e.id}`}
            onPress={() => router.push({ pathname: "/stats-exercise", params: { id: e.id } })}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}
          >
            <View style={styles.name}>
              <Text style={[styles.text, styles.shrink, { color: c.text }]}>{e.name}</Text>
              <EquipmentBadge equipment={e.equipment} />
            </View>
            <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  detail: { marginTop: 2 },
  toggle: { fontFamily: fonts.dmSans[700], marginTop: 4 },
  versions: { marginBottom: 16 },
  heading: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 24, marginBottom: 8 },
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10 },
  name: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 2 },
  shrink: { flexShrink: 1 },
});
