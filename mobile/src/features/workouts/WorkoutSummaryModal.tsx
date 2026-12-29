import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtDuration, setsWord } from "@/domain/formatters";
import { shareCard, type ShareWorkout } from "@/domain/shareCard";
import { planResultText, summaryCheer, type WorkoutSummary } from "@/domain/workoutSummary";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { fonts, pwaBarlow, tabularNums, typeScale, useTheme } from "@/theme";
import { Button, LiftedToggle, Modal, MuscleMapToggle, showToast } from "@/ui";
import { formatNumber } from "@/domain/numberFormat";
import { ShareCard, type ShareCardHandle } from "./ShareCard";

interface Props {
  summary: WorkoutSummary | null;
  workout: ShareWorkout;
  /** "Gotowe", the close button, Android back and a backdrop tap all end here. */
  onClose: () => void;
  /** "Wróć do treningu": the workout is in progress again (ADR 089). */
  onReopen: () => void;
  outsideGoal?: boolean;
  /** Changes whether the workout counts towards the weekly goal (ADR 125), saved at once. */
  onOutsideGoal?: (outsideGoal: boolean) => void;
}

const kg = (n: number) => `${formatNumber(n)} kg`;

/** Shown right after a workout is finished (#154, PWA WorkoutSummaryModal): praise (#225), time, reps and the exercises. Data comes from the local DB. */
export function WorkoutSummaryModal({ summary, workout, onClose, onReopen, outsideGoal = false, onOutsideGoal }: Props) {
  const picture = useRef<ShareCardHandle>(null);
  const [sharing, setSharing] = useState(false);
  const { theme, display } = useTheme();
  const c = theme.colors;
  if (!summary) return null;
  const { totals } = summary;
  const cheer = summaryCheer(totals, summary.plan);
  const share = async () => {
    setSharing(true);
    try {
      await picture.current?.share();
    } catch {
      showToast("Nie udało się udostępnić treningu");
    }
    setSharing(false);
  };
  const stats: Array<[string, string, string]> = [
    ["summary-duration", "Czas", fmtDuration(summary.durationSeconds)],
    ["summary-reps", "Powtórzenia", String(totals.reps)],
  ];
  const heading = [styles.heading, { color: c.textMuted }];

  return (
    <Modal isOpen onClose={onClose} title="Trening zakończony" subtitle="Podsumowanie">
      <ScrollView testID="workout-summary" style={styles.scroll} contentContainerStyle={styles.content}>
        {cheer ? (
          <Text testID="summary-cheer" style={[styles.cheer, display(900), { color: c.a1 }]}>
            {cheer}
          </Text>
        ) : null}
        {summary.plan ? (
          <Text testID="summary-plan" style={[styles.plan, tabularNums, { color: c.textSub }]}>
            {planResultText(summary.plan)}
          </Text>
        ) : null}
        <View style={styles.grid}>
          {stats.map(([id, label, value]) => (
            <View key={id} testID={id} style={[styles.stat, { backgroundColor: c.surface2 }]}>
              <Text style={heading}>{label}</Text>
              <Text style={[styles.statValue, { color: c.text }]}>{value}</Text>
            </View>
          ))}
        </View>

        {onOutsideGoal ? (
          <View style={styles.goal} testID="summary-goal">
            <Text style={[styles.goalText, { color: c.textMuted }]}>{outsideGoal ? "Ten trening jest poza celem tygodnia." : "Liczy się do celu tygodnia."}</Text>
            <Pressable accessibilityRole="button" testID="summary-goal-toggle" onPress={() => onOutsideGoal(!outsideGoal)} style={styles.goalButton}>
              <Text style={[styles.goalLink, { color: c.a2 }]}>{outsideGoal ? "Licz" : "Nie licz"}</Text>
            </Pressable>
          </View>
        ) : null}

        <LiftedToggle kg={summary.lifted} />

        <MuscleMapToggle load={summary.muscles} gender={loadBodyGender()} />

        <Text style={heading}>Ćwiczenia ({totals.exercises})</Text>
        <View style={styles.list}>
          {summary.exercises.map((e) => {
            const cmp = summary.comparisons?.[e.exerciseId];
            return (
            <View key={e.exerciseId} style={[styles.row, { backgroundColor: c.surface2 }]}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: c.text }]}>{e.name}</Text>
                {cmp?.record ? (
                  <Text testID={`summary-record-${e.exerciseId}`} style={[styles.badge, { color: c.medal, backgroundColor: c.medalBg }]}>
                    Rekord
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.meta, { color: c.textSub }]}>
                {`${e.sets} ${setsWord(e.sets)}`}
                {e.bestWeight !== null ? ` · najlepsza ${kg(e.bestWeight)} × ${e.bestReps}` : ""}
              </Text>
            </View>
            );
          })}
        </View>

      </ScrollView>
      <Button fullWidth testID="workout-summary-done" onPress={onClose}>
        Gotowe
      </Button>
      {totals.sets > 0 ? (
        <>
          <ShareCard ref={picture} shapes={shareCard(workout, summary)} date={workout.date} />
          <Button fullWidth variant="secondary" testID="workout-summary-share" style={styles.reopen} disabled={sharing} onPress={() => void share()}>
            Udostępnij
          </Button>
        </>
      ) : null}
      <Button fullWidth variant="secondary" testID="workout-summary-reopen" style={styles.reopen} onPress={onReopen}>
        Wróć do treningu
      </Button>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 440, marginBottom: 14 },
  reopen: { marginTop: 10 },
  cheer: { fontFamily: pwaBarlow[900], fontSize: 26, lineHeight: 30, marginBottom: 4 },
  plan: { fontFamily: fonts.dmSans[600], fontSize: 15, lineHeight: 20, marginTop: -4, marginBottom: 4 },
  content: { gap: 8 },
  goal: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  goalText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  goalButton: { minHeight: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: 8 },
  goalLink: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19.5 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow: 1, flexBasis: "45%", borderRadius: 12, padding: 12 },
  statValue: { fontFamily: fonts.dmSans[700], fontSize: 20, marginTop: 2 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, marginTop: 6 },
  list: { gap: 8 },
  row: { borderRadius: 12, padding: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { fontFamily: fonts.dmSans[600], fontSize: 14 },
  badge: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden" },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, marginTop: 2 },
});
