import { useIsFocused, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createWorkout, duplicatePlan, listPlans } from "@/db/repositories";
import { ownCopyOf } from "@/domain/starterPlans";
import { weightOn } from "@/domain/bodyWeight";
import { exercisesWord } from "@/domain/formatters";
import { homeHints, quickStartPlans } from "@/domain/homeHints";
import { summaryStats } from "@/domain/summaryStats";
import type { WorkoutPlan } from "@/domain/types";
import { localDayString, planLabel } from "@/domain/workoutDates";
import { BodyWeightDialog, useBodyWeights } from "@/features/bodyWeight";
import { loadProgressionSettings, loadWeightStep, loadWeightTracking } from "@/features/settings/progressionStore";
import { useAction, useDb } from "@/providers";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, PulseDot, showToast, useBarClearance } from "@/ui";
import { usePlansForNewWorkout, useTrainings } from "./queries";
import { StarterPlanCard } from "./StarterPlanCard";
import { SummaryStatsCard } from "./SummaryStatsCard";
import { ActiveCard } from "./TrainingsScreen";

/**
 * Start tab (#404, ADR 056), the first screen after opening the app: the summary card, today's weight when it is
 * missing, the workout in progress or a one-tap start (favourite plans, next in rotation first, and an empty workout),
 * and up to two quiet hints from the user's own data. Same as the PWA's HomeScreen.
 */
export function HomeScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const act = useAction();
  const { userId } = useDb();
  const { workouts, goals, builtinPlans } = useTrainings(useIsFocused());
  const plans = usePlansForNewWorkout(userId);
  const weights = useBodyWeights();
  const [weighing, setWeighing] = useState(false);
  const today = localDayString(new Date());
  const tracking = loadWeightTracking(weights.length > 0);
  const stats = useMemo(() => summaryStats(workouts, new Date(), { goals, bodyWeights: weights }), [workouts, goals, weights]);
  const draft = workouts.find((w) => w.status === "DRAFT");
  const quick = useMemo(() => quickStartPlans(plans, workouts, userId), [plans, workouts, userId]);
  const hints = useMemo(() => {
    const settings = loadProgressionSettings();
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weights, today)?.kg ?? null) : null;
    return homeHints(workouts, new Date(), quick[0] ?? null, settings, loadWeightStep(), bodyKg);
  }, [workouts, quick, tracking, weights, today]);

  const open = (id: string) => router.push({ pathname: "/workout/[id]", params: { id } });
  const newWorkout = () => router.push("/workout-new");
  // One tap, as from a plan card: the plan's short name, date now, no gym. A built-in plan (the starter card)
  // is a template: the workout runs on the user's own copy, made now under the plan's name or reused (ADR 058).
  const startPlan = (template: WorkoutPlan) => {
    try {
      const w = act((ctx) => {
        const p =
          template.creatorUserId !== null
            ? template
            : (ownCopyOf(listPlans(ctx.db, "mine", ctx.userId), template, ctx.userId) ?? duplicatePlan(ctx, template.id, template.name));
        return createWorkout(ctx, { workoutDate: new Date().toISOString(), workoutName: planLabel(p), workoutPlanId: p.id });
      });
      open(w.id);
    } catch {
      showToast("Błąd tworzenia treningu");
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: clearance }}
      showsVerticalScrollIndicator={false}
    >
      <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
        Start
      </Text>

      <SummaryStatsCard stats={stats} onAddWeight={tracking ? () => setWeighing(true) : undefined} />
      {/* With an empty log the tile itself reads "Dodaj dzisiejszą wagę"; the button covers a day without an entry. */}
      {tracking && weights.length > 0 && !weights.some((e) => e.date === today) ? (
        <View style={styles.weight}>
          <Button variant="secondary" fullWidth testID="home-add-weight" onPress={() => setWeighing(true)}>
            Dodaj dzisiejszą wagę
          </Button>
        </View>
      ) : null}
      {weighing ? <BodyWeightDialog date={today} initialKg={weightOn(weights, today)?.kg ?? null} onClose={() => setWeighing(false)} /> : null}

      {draft ? (
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <PulseDot color="#fbbf24" />
            <Text style={[styles.label, { color: c.textSub }]}>Trening w toku</Text>
          </View>
          <ActiveCard workout={draft} onPress={open} />
        </View>
      ) : workouts.length === 0 ? (
        <View style={styles.section}>
          <StarterPlanCard plans={builtinPlans} onStart={startPlan} onEmptyWorkout={newWorkout} />
        </View>
      ) : (
        <View style={styles.section} testID="quick-start">
          <Text style={[styles.label, styles.labelRow, { color: c.textSub }]}>Zacznij trening</Text>
          <View style={styles.list}>
            {quick.map((plan) => (
              <Pressable
                key={plan.id}
                accessibilityRole="button"
                testID={`quick-plan-${plan.id}`}
                onPress={() => startPlan(plan)}
                style={({ pressed }) => [
                  styles.plan,
                  { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.99 : 1 }] },
                ]}
              >
                <View style={styles.planMain}>
                  <Text numberOfLines={1} style={[styles.planName, display(700, true), { color: c.text }]}>
                    {planLabel(plan)}
                  </Text>
                  <Text style={[styles.planMeta, tabularNums, { color: c.textMuted }]}>
                    {plan.items.length} {exercisesWord(plan.items.length)}
                  </Text>
                </View>
                <Text style={[styles.go, { backgroundColor: c.btnBg, color: c.onAccent }]}>Zacznij</Text>
              </Pressable>
            ))}
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button variant="secondary" fullWidth onPress={newWorkout}>
                  Pusty trening
                </Button>
              </View>
              <View style={styles.flex}>
                <Button variant="ghost" fullWidth onPress={() => router.navigate("/plans")}>
                  Wszystkie plany
                </Button>
              </View>
            </View>
          </View>
        </View>
      )}

      {hints.length > 0 ? (
        <View style={styles.list} testID="home-hints">
          {hints.map((h) => (
            <View key={h.kind} style={[styles.hint, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.hintTitle, { color: c.text }]}>{h.title}</Text>
              <Text style={[styles.hintDetail, { color: c.textSub }]}>{h.detail}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75, marginBottom: 16 },
  weight: { marginTop: -8, marginBottom: 20 },
  section: { marginBottom: 24 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  list: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  flex: { flex: 1 },
  plan: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  planMain: { flex: 1, minWidth: 0 },
  planName: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 22 },
  planMeta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  go: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    overflow: "hidden",
  },
  hint: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  hintTitle: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  hintDetail: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
