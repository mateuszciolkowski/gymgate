import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useMemo, useReducer, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getProfile } from "@/db/repositories";
import type { Db } from "@/db/types";
import { weightOn } from "@/domain/bodyWeight";
import { exercisesWord } from "@/domain/formatters";
import { formatNumber } from "@/domain/numberFormat";
import { activeGroup, dayTitle, recommendedDayId } from "@/domain/planDays";
import { dipNote, homeHints, quickStartPlans } from "@/domain/homeHints";
import { otherWorkouts } from "@/domain/planShelf";
import type { WorkoutPlan } from "@/domain/types";
import { localDayString, mainWorkouts, planLabel, trainedToday } from "@/domain/workoutDates";
import { PlanChangedCard } from "@/features/coach";
import { BodyWeightDialog, useBodyWeights } from "@/features/bodyWeight";
import { ArticleCard } from "@/features/knowledge";
import { setupDue, setupStorageKey } from "@/domain/firstSetup";
import { loadDeviceFlag, loadProgressionSettings, loadWeightStep, loadWeightTracking, saveDeviceFlag } from "@/features/settings/progressionStore";
import { loadWeightUnit, useStatsUnit } from "@/features/settings/weightUnitStore";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, PulseDot, showToast, useBarClearance } from "@/ui";
import { Stagger } from "@/ui/motion";
import { useLastTab } from "@/ui/navigation/NavContext";
import { usePlansForNewWorkout, useTrainings } from "./queries";
import { FirstSetupCard } from "./FirstSetupCard";
import { LiftedFact } from "./LiftedFact";
import { planMatchSkipKey } from "@/domain/planMatch";
import { PlanMatchCard } from "./PlanMatchCard";
import { copyBuiltInPlan, openOrStartFromPlan } from "./startFromPlan";
import { ExtraWorkouts } from "./OtherWorkouts";
import { PrivacyNewsCard } from "./PrivacyNewsCard";
import { TodayPlan } from "./TodayPlan";
import { ActiveCard } from "./TrainingsScreen";

/**
 * Start tab (#404, ADR 056), the first screen after opening the app. First what to do now (ADR 076): the workout in
 * progress, "Trening zrobiony" after a workout today (ADR 098), today's day of the active plan with one button, or without one the plan survey (ADR 100) or the favourite plans; then "Luźny trening" (ADR 130), the weight
 * entry when today's is missing, up to two quiet hints from the user's own data, a fun fact (ADR 120) and one article to read (ADR 112). Same as the PWA's HomeScreen.
 */
export function HomeScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const entered = useLastTab();
  const router = useRouter();
  const act = useAction();
  const { userId } = useDb();
  const { workouts, builtinPlans } = useTrainings(useIsFocused());
  const plans = usePlansForNewWorkout(userId);
  const weights = useBodyWeights();
  const [weighing, setWeighing] = useState(false);
  const statsUnit = useStatsUnit();
  const today = localDayString(new Date());
  const tracking = loadWeightTracking(weights.length > 0);
  const draft = workouts.find((w) => w.status === "DRAFT");
  const quick = useMemo(() => quickStartPlans(plans, workouts, userId), [plans, workouts, userId]);
  const activeKey = useDbQuery(useCallback((db: Db) => getProfile(db)?.activePlanKey ?? null, []));
  const ownPlans = useMemo(() => plans.filter((p) => p.creatorUserId === userId), [plans, userId]);
  const active = useMemo(() => activeGroup(ownPlans, activeKey), [ownPlans, activeKey]);
  const extraRows = useMemo(() => (active ? otherWorkouts(ownPlans, active.key, workouts) : []), [ownPlans, active, workouts]);
  // An answer kept on the device changes what Start shows.
  const [, flagSaved] = useReducer((n: number) => n + 1, 0);
  const skipKey = planMatchSkipKey(userId);
  const setupKey = setupStorageKey(userId);
  const recommended = useMemo(() => (active ? recommendedDayId(active.days, workouts) : null), [active, workouts]);
  const nextPlan = active ? (active.days.find((d) => d.id === recommended) ?? null) : (quick[0] ?? null);
  const homeGym = useDbQuery(useCallback((db: Db) => getProfile(db)?.defaultGymId ?? null, []));
  const hints = useMemo(() => {
    const settings = loadProgressionSettings();
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weights, today)?.kg ?? null) : null;
    return homeHints(workouts, new Date(), nextPlan, settings, loadWeightStep(), bodyKg, loadWeightUnit, homeGym);
  }, [workouts, nextPlan, tracking, weights, today, homeGym]);
  const dip = useMemo(() => dipNote(workouts, new Date(), homeGym), [workouts, homeGym]);
  const lastKg = weightOn(weights, today)?.kg ?? null;

  const open = (id: string) => router.navigate({ pathname: "/workout/[id]", params: { id } });
  const newWorkout = () => router.push("/workout-new");
  // One tap, as from a plan card: the plan's short name, date now, no gym, the plan's exercises already in it.
  const startPlan = (plan: WorkoutPlan) => {
    try {
      open(act((ctx) => openOrStartFromPlan(ctx, plan)).id);
    } catch {
      showToast("Nie udało się utworzyć treningu");
    }
  };
  // "Wybieram ten plan" (ADR 100): the whole plan becomes the user's own and active; no workout starts.
  const choosePlan = (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    try {
      act((ctx) => copyBuiltInPlan(ctx, firstDay, fitted));
    } catch {
      showToast("Nie udało się zapisać planu. Spróbuj ponownie.");
    }
  };

  const planRow = (plan: WorkoutPlan, title: string) => (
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
          {title}
        </Text>
        <Text style={[styles.planMeta, tabularNums, { color: c.textMuted }]}>
          {plan.items.length} {exercisesWord(plan.items.length)}
        </Text>
      </View>
      <Text style={[styles.go, { backgroundColor: c.btnBg, color: c.onAccent }]}>Zacznij</Text>
    </Pressable>
  );

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: clearance }}
      showsVerticalScrollIndicator={false}
    >
      <Stagger replay={entered}>
      <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
        Start
      </Text>

      {draft ? null : <PlanChangedCard />}
      <PrivacyNewsCard key={userId} userId={userId} />

      {draft ? (
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <PulseDot color="#fbbf24" />
            <Text style={[styles.label, { color: c.textSub }]}>Trening w toku</Text>
          </View>
          <ActiveCard workout={draft} onPress={open} />
        </View>
      ) : trainedToday(mainWorkouts(workouts, active?.days ?? [])) ? (
        <View testID="done-today" style={[styles.section, styles.done, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.label, { color: c.textSub }]}>Dziś</Text>
          <Text style={[styles.doneTitle, display(800, true), { color: c.text }]}>Trening zrobiony</Text>
          {active && nextPlan ? <Text style={[styles.doneNext, { color: c.textMuted }]}>Następnym razem: {dayTitle(nextPlan)}</Text> : null}
        </View>
      ) : setupDue({ hasPlan: !!active, workouts: workouts.length, answered: loadDeviceFlag(setupKey) }) ? (
        <View style={styles.section}>
          <FirstSetupCard
            onDone={() => {
              saveDeviceFlag(setupKey);
              flagSaved();
            }}
          />
        </View>
      ) : active ? (
        <View style={styles.section} testID="home-active-plan">
          <TodayPlan group={active} workouts={workouts} testIDPrefix="quick-plan" onStart={startPlan} />
        </View>
      ) : ownPlans.length === 0 ? (
        loadDeviceFlag(skipKey) ? null : <View style={styles.section}>
          <PlanMatchCard plans={builtinPlans} onChoose={choosePlan} onOpenPlans={() => router.navigate("/plans")} onEmptyWorkout={newWorkout} onDismiss={() => {
            saveDeviceFlag(skipKey);
            flagSaved();
          }} />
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

      {draft ? null : <ExtraWorkouts rows={extraRows} testIDPrefix="quick-plan" onStart={startPlan} />}

      {tracking && !weights.some((e) => e.date === today) ? (
        <Pressable
          accessibilityRole="button"
          testID="weight-due"
          onPress={() => setWeighing(true)}
          style={({ pressed }) => [styles.plan, styles.weight, { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
        >
          <View style={styles.planMain}>
            <Text style={[styles.hintTitle, { color: c.text }]}>Dzisiejsza waga</Text>
            {lastKg ? <Text style={[styles.planMeta, tabularNums, { color: c.textMuted }]}>Ostatnio {formatNumber(lastKg)} kg</Text> : null}
          </View>
          <Text style={[styles.weightAdd, { color: c.a2 }]}>Dodaj</Text>
        </Pressable>
      ) : null}
      {dip ? (
        <View testID="dip-note" style={[styles.hint, styles.dip, { backgroundColor: c.surface2, borderColor: c.borderStrong }]}>
          <View style={styles.dipIcon}>
            <Icon name="trendDown" color={c.text} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.hintTitle, styles.dipTitle, { color: c.text }]}>{dip.title}</Text>
            <Text style={[styles.hintDetail, styles.dipDetail, { color: c.text }]}>{dip.detail}</Text>
          </View>
        </View>
      ) : null}
      {weighing ? <BodyWeightDialog date={today} initialKg={weightOn(weights, today)?.kg ?? null} onClose={() => setWeighing(false)} /> : null}

      {hints.length > 0 ? (
        <View style={[styles.list, styles.hints]} testID="home-hints">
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
      {draft ? null : <LiftedFact workouts={workouts} unit={statsUnit} />}
      <ArticleCard />
      </Stagger>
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
  weight: { marginBottom: 20 },
  weightAdd: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 20 },
  hints: { marginBottom: 20 },
  activeHint: { marginBottom: 24 },
  done: { borderRadius: 16, borderWidth: 1, padding: 16 },
  doneTitle: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 28 },
  doneNext: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginTop: 4 },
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
  dip: { flexDirection: "row", gap: 12, marginBottom: 20 },
  dipIcon: { paddingTop: 2 },
  dipTitle: { fontFamily: fonts.dmSans[700] },
  dipDetail: { fontSize: 13, lineHeight: 20 },
  hintTitle: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  hintDetail: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
