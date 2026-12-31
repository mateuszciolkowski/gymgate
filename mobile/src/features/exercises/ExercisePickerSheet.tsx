import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { addExerciseWithPair, addItemPairedWith } from "@/db/repositories";
import { addAlternativeToDraft, appendToDraft, getDraft } from "@/features/plans/draftStore";
import { useExercises, useWorkout } from "@/features/workouts/queries";
import { useAction } from "@/providers";
import { pwaBarlow, useTheme } from "@/theme";
import { Button, guardWrite, Icon, IconButton } from "@/ui";
import { ExerciseList } from "./ExerciseList";

/**
 * Bottom sheet "Wybierz ćwiczenie" (PWA ExerciseSelectionModal + ExerciseList in select mode). Adds the pick to a workout
 * (`workoutId`) or to the plan form draft (`planKey`); with `alternativeFor` as an alternative of that plan exercise (#295).
 */
export function ExercisePickerSheet({
  workoutId,
  planKey,
  alternativeFor,
  pairWith,
}: {
  workoutId?: string;
  planKey?: string;
  alternativeFor?: string;
  /** Workout item to put the pick in a superset pair with (#341). */
  pairWith?: string;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const act = useAction();
  const workout = useWorkout(workoutId ?? "");
  const all = useExercises();
  // The plan draft cannot change while this sheet is open, so reading it once is enough.
  const added = useMemo(() => {
    if (!planKey) return new Set(workout?.items.map((i) => i.exerciseId));
    const items = getDraft(planKey)?.items ?? [];
    if (!alternativeFor) return new Set(items.map((i) => i.exerciseId));
    const item = items.find((i) => i.exerciseId === alternativeFor);
    return new Set([alternativeFor, ...(item?.alternatives ?? []).map((a) => a.id)]);
  }, [planKey, alternativeFor, workout]);

  const altName = planKey && alternativeFor ? all.find((e) => e.id === alternativeFor)?.name : undefined;

  const close = () =>
    router.canGoBack() ? router.back() : router.replace(planKey ? "/plans" : "/home");
  const select = (exerciseId: string) => {
    if (planKey) {
      const exercise = all.find((e) => e.id === exerciseId);
      if (exercise && alternativeFor) addAlternativeToDraft(planKey, alternativeFor, exercise);
      else if (exercise) appendToDraft(planKey, exercise);
    } else if (workoutId) {
      guardWrite(() => act((ctx) => (pairWith ? addItemPairedWith(ctx, pairWith, exerciseId) : addExerciseWithPair(ctx, workoutId, exerciseId))));
    }
    close();
  };

  // The keyboard pushes the sheet up (its 90% height shrinks) so the results stay above it and tappable.
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Zamknij" />
      <View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            backgroundColor: c.surface,
            borderColor: c.borderMed,
            boxShadow: [{ offsetX: 0, offsetY: -8, blurRadius: 40, color: "rgba(0,0,0,0.6)" }],
          },
        ]}
      >
        <View style={[styles.top, { borderBottomColor: c.border }]}>
          <View style={[styles.handle, { backgroundColor: c.surface3 }]} />
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={[styles.title, display(900, true), { color: c.text }, altName ? [styles.titleAlt, display(700)] : null]}>
              {altName ? `Alternatywa dla: ${altName}` : "Wybierz ćwiczenie"}
            </Text>
            <IconButton label="Zamknij" variant="secondary" size={32} testID="picker-close" onPress={close}>
              <Icon name="close" size={15} strokeWidth={2} color={c.text} />
            </IconButton>
          </View>
          <Button
            testID="picker-new-exercise"
            variant="secondary"
            fullWidth
            icon={<Icon name="plusLines" size={17} strokeWidth={2.5} color={c.text} />}
            onPress={() =>
              router.replace({
                pathname: "/exercise-new",
                params: planKey ? { planKey, ...(alternativeFor && { alternativeFor }) } : { workoutId, ...(pairWith && { pairWith }) },
              })
            }
          >
            Dodaj nowe ćwiczenie
          </Button>
        </View>

        <ExerciseList mode="select" excludeIds={added} onSelect={select} bottomPadding={16} familyOf={planKey ? alternativeFor : undefined} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.7)" },
  sheet: {
    height: "90%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  top: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, borderBottomWidth: 1 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 16 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  title: { flexShrink: 1, fontFamily: pwaBarlow[900], fontSize: 24, lineHeight: 32 },
  // "Alternatywa dla: <long name>" at section-heading size, so it fits in about two lines.
  titleAlt: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 23 },
});
