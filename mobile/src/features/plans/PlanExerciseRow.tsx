import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import type { Exercise } from "@/domain/types";
import { ExercisePhotoButton } from "@/features/workouts/ExercisePhotoButton";
import { fonts, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

/** An exercise of a plan's day: photo, name and a line under it; the same on Plany and in the survey (ADR 117, PWA PlanExerciseRow). */
export function PlanExerciseRow({ exercise, name, sub, first, mark, action, children }: {
  exercise: Pick<Exercise, "name" | "photos"> | undefined;
  name: string;
  sub: string;
  first: boolean;
  /** Beside the name, e.g. of a superset. */
  mark?: ReactNode;
  /** At the end of the row. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  const c = useTheme().theme.colors;
  return (
    <View style={[styles.item, !first && { borderTopWidth: 1, borderTopColor: c.border }]}>
      {exercise?.photos?.length ? (
        <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
      ) : (
        <View style={[styles.noPhoto, { backgroundColor: c.surface2 }]}>
          <Icon name="dumbbell" size={20} color={c.textMuted} />
        </View>
      )}
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <Text style={[styles.name, { color: c.text }]}>{name}</Text>
          {mark}
        </View>
        <Text style={[styles.sub, { color: c.textSub }]}>{sub}</Text>
        {children}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 10 },
  noPhoto: { width: 44, height: 44, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
  sub: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
});
