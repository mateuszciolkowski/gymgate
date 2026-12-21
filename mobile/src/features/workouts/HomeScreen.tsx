import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createWorkout, duplicatePlan, getProfile, listPlans } from "@/db/repositories";
import type { Db } from "@/db/types";
import { ownCopyOf } from "@/domain/starterPlans";
import { weightOn } from "@/domain/bodyWeight";
import { exercisesWord } from "@/domain/formatters";
import { activeGroup, dayTitle, recommendedDayId, startDays } from "@/domain/planDays";
import { dipNote, homeHints, quickStartPlans } from "@/domain/homeHints";
import { summaryStats } from "@/domain/summaryStats";
import type { WorkoutPlan } from "@/domain/types";
import { localDayString, planLabel } from "@/domain/workoutDates";
import { BodyWeightDialog, useBodyWeights } from "@/features/bodyWeight";
import { loadProgressionSettings, loadWeightStep, loadWeightTracking } from "@/features/settings/progressionStore";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, PulseDot, showToast, useBarClearance } from "@/ui";
import { usePlansForNewWorkout, useTrainings } from "./queries";
import { StarterPlanCard } from "./StarterPlanCard";
import { SummaryStatsCard } from "./SummaryStatsCard";
import { ActiveCard } from "./TrainingsScreen";

/**
 * Start tab (#404, ADR 056), the first screen after opening the app: the summary card, today's weight when it is
 * missing, the workout in progress or a one-tap start (favourite plans, next in rotation first, and an empty workout),
 * and up to two quiet hints from the user's own data. With an active plan (ADR 067) the start lists that plan's days
 * in order, the recommended one marked "Zalecany dziś", instead of the favourites. Same as the PWA's HomeScreen.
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
  const activeKey = useDbQuery(useCallback((db: Db) => getProfile(db)?.activePlanKey ?? null, []));
  const active = useMemo(() => activeGroup(plans.filter((p) => p.creatorUserId === userId), activeKey), [plans, userId, activeKey]);
  const recommended = useMemo(() => (active ? recommendedDayId(active.days, workouts) : null), [active, workouts]);
  const nextPlan = active ? (active.days.find((d) => d.id === recommended) ?? null) : (quick[0] ?? null);
  const hints = useMemo(() => {
    const settings = loadProgressionSettings();
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weights, today)?.kg ?? null) : null;
    return homeHints(workouts, new Date(), nextPlan, settings, loadWeightStep(), bodyKg);
  }, [workouts, nextPlan, tracking, weights, today]);
  const dip = useMemo(() => dipNote(workouts, new Date()), [workouts]);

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

  // Extra days (ADR 070) come after the plan's regular days, in their own order.
  // `quiet`: another row is the recommended one, so its "Zacznij" stands out alone (ADR 073).
  const activeDays = active ? startDays(active.days) : [];
  const planRow = (plan: WorkoutPlan, title: string, isRecommended = false, quiet = false) => (
    <Pressable
      key={plan.id}
      accessibilityRole="button"
      testID={`quick-plan-${plan.id}`}
      onPress={() => startPlan(plan)}
      style={({ pressed }) => [
        styles.plan,
        { backgroundColor: c.surface, borderColor: isRecommended ? c.a1 : c.border, transform: [{ scale: pressed ? 0.99 : 1 }] },
      ]}
    >
      <View style={styles.planMain}>
        <Text numberOfLines={1} style={[styles.planName, display(700, true), { color: c.text }]}>
          {title}
        </Text>
        <Text style={[styles.planMeta, tabularNums, { color: c.textMuted }]}>
          {plan.items.length} {exercisesWord(plan.items.length)}
        </Text>
      </View>
      {isRecommended ? (
        <Text testID="home-recommended" style={[styles.chip, { color: c.a1, borderColor: c.a1 }]}>
          Zalecany dziś
        </Text>
      ) : null}
      {plan.dayOptional ? (
        <Text testID={`home-extra-${plan.id}`} style={[styles.chip, { color: c.textMuted, borderColor: c.borderMed }]}>
          Dodatkowy
        </Text>
      ) : null}
      <Text style={[styles.go, quiet ? { backgroundColor: c.surface2, color: c.text } : { backgroundColor: c.btnBg, color: c.onAccent }]}>Zacznij</Text>
    </Pressable>
  );

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: clearance }}
      showsVerticalScrollIndicator={false}
    >
      <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
        Start
      </Text>

      <Text style={[styles.label, styles.labelRow, { color: c.textSub }]}>Twoje osiągnięcia</Text>
      <SummaryStatsCard stats={stats} tracking={tracking} weightDue={!weights.some((e) => e.date === today)} onAddWeight={() => setWeighing(true)} />
      {dip ? (
        <View testID="dip-note" style={[styles.hint, styles.dip, { backgroundColor: `${c.error}1F`, borderColor: `${c.error}66` }]}>
          <Text style={[styles.hintTitle, { color: c.error }]}>{dip.title}</Text>
          <Text style={[styles.hintDetail, { color: c.textSub }]}>{dip.detail}</Text>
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
      ) : active ? (
        <View style={styles.section} testID="home-active-plan">
          {/* "Szybki trening" names the section; the active plan's name is the quiet part (owner, 21.12.2026). */}
          <Text numberOfLines={1} style={[styles.label, styles.labelRow, { color: c.textSub }]}>
            Szybki trening<Text style={[styles.labelQuiet, { color: c.textMuted }]}> · {active.name}</Text>
          </Text>
          <View style={styles.list}>{activeDays.map((day) => planRow(day, dayTitle(day), day.id === recommended, recommended !== null && day.id !== recommended))}</View>
        </View>
      ) : workouts.length === 0 ? (
        <View style={styles.section}>
          <StarterPlanCard plans={builtinPlans} onStart={startPlan} onEmptyWorkout={newWorkout} />
        </View>
      ) : (
        <View style={styles.section}>
          {/* No active plan (or it was deleted): the favourites as before, with a pointer to the active plan (ADR 067). */}
          <View testID="home-active-hint" style={[styles.plan, styles.activeHint, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.planMeta, styles.flex, { color: c.textSub }]}>Ustaw plan jako aktywny, a tu zobaczysz jego dni.</Text>
            <Button variant="secondary" testID="home-open-plans" onPress={() => router.navigate("/plans")}>
              Wybierz plan
            </Button>
          </View>
          {quick.length > 0 ? (
            <View testID="quick-start">
              <Text style={[styles.label, styles.labelRow, { color: c.textSub }]}>Zacznij trening</Text>
              <View style={styles.list}>{quick.map((plan) => planRow(plan, planLabel(plan)))}</View>
            </View>
          ) : null}
        </View>
      )}

      {hints.length > 0 ? (
        <View style={styles.list} testID="home-hints">
          <Text style={[styles.label, { color: c.textSub }]}>
            Podpowiedzi{active && nextPlan ? <Text style={[styles.labelQuiet, { color: c.textMuted }]}> · {dayTitle(nextPlan)}</Text> : null}
          </Text>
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
  section: { marginBottom: 24 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  labelQuiet: { fontFamily: fonts.dmSans[400] },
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
  activeHint: { marginBottom: 24 },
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
  chip: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  hint: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  dip: { marginTop: -8, marginBottom: 20 },
  hintTitle: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  hintDetail: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
