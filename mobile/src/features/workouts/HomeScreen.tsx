import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useMemo, useReducer, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getProfile } from "@/db/repositories";
import type { Db } from "@/db/types";
import { weightOn } from "@/domain/bodyWeight";
import { dayCards, weekTile } from "@/domain/dayCard";
import { exercisesWord, fmtDuration, setsWord } from "@/domain/formatters";
import { formatNumber } from "@/domain/numberFormat";
import { activeGroup, dayTitle, recommendedDayId } from "@/domain/planDays";
import { coachFirst, waitingTips } from "@/domain/coachTip";
import { quickStartPlans } from "@/domain/homeHints";
import { otherWorkouts } from "@/domain/planShelf";
import type { WorkoutPlan } from "@/domain/types";
import { localDayString, mainWorkouts, planLabel, trainedToday } from "@/domain/workoutDates";
import { PlanChangedCard, SettingsChangedCard } from "@/features/coach";
import { BodyWeightDialog, useBodyWeights } from "@/features/bodyWeight";
import { ArticleCard } from "@/features/knowledge";
import { setupDue, setupStorageKey } from "@/domain/firstSetup";
import { deviceGoals, loadDeviceFlag, loadProgressionSettings, loadWeightStep, loadWeightTracking, saveDeviceFlag } from "@/features/settings/progressionStore";
import { loadWeightUnit, useStatsUnit } from "@/features/settings/weightUnitStore";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Modal, PulseDot, showToast, useBarClearance, useOpenAfterClose } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";
import { StartTile } from "@/ui/StartTile";
import { Stagger } from "@/ui/motion";
import { useLastTab } from "@/ui/navigation/NavContext";
import { usePlansForNewWorkout, useTrainings } from "./queries";
import { FirstSetupCard } from "./FirstSetupCard";
import { DayCard } from "./DayCard";
import { planMatchSkipKey } from "@/domain/planMatch";
import { PlanMatchCard } from "./PlanMatchCard";
import { copyBuiltInPlan, openOrStartFromPlan } from "./startFromPlan";
import { ExtraWorkouts } from "./OtherWorkouts";
import { OtherDays, TodayPlan } from "./TodayPlan";
import { ActiveCard } from "./TrainingsScreen";

/**
 * Start tab (#404, ADR 056), the first screen after opening the app. First what to do now (ADR 076): the workout in
 * progress, "Zrobiony" after a workout today (ADR 098), today's day of the active plan with one button, or without one the plan
 * survey (ADR 100) or the favourite plans. Under it the cards of the day (ADR 172), two tiles (the week and one article), today's
 * weight when missing, and "Luźny trening" (ADR 130). Same as the PWA's HomeScreen.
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
  const { workouts, builtinPlans, place } = useTrainings(useIsFocused());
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
  const accountGoals = useDbQuery(useCallback((db: Db) => getProfile(db)?.weeklyGoals ?? null, []));
  const goals = useMemo(() => accountGoals ?? deviceGoals(), [accountGoals]);
  const doneToday = !draft && trainedToday(mainWorkouts(workouts, active?.days ?? []));
  const coachTips = useDbQuery(useCallback((db: Db) => getProfile(db)?.coachTips ?? null, []));
  const cards = useMemo(() => {
    // Start promises nothing else than what the coach asks for (ADR 177).
    const settings = coachFirst(loadProgressionSettings(), waitingTips(coachTips, workouts));
    const bodyKg = settings.useBodyWeight && tracking ? (weightOn(weights, today)?.kg ?? null) : null;
    return dayCards({ workouts, now: new Date(), plan: nextPlan, doneToday, settings, step: loadWeightStep(), bodyKg, unitOf: loadWeightUnit, defaultGymId: homeGym, place, goals });
  }, [workouts, nextPlan, doneToday, tracking, weights, today, homeGym, place, goals, coachTips]);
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

  const [showingDays, setShowingDays] = useState(false);
  const { openAfterClose, onDismiss } = useOpenAfterClose(() => setShowingDays(false));
  const main = mainWorkouts(workouts, active?.days ?? []);
  const lastDone = doneToday ? main.filter((w) => w.status === "COMPLETED").reduce((a, b) => (b.workoutDate > a.workoutDate ? b : a)) : null;
  const doneSets = lastDone?.items.reduce((n, i) => n + i.sets.length, 0) ?? 0;
  const planDays = active?.days.filter((d) => !d.dayOptional).length ?? 0;
  const week = weekTile(workouts, new Date(), goals, planDays);
  // An extra workout fills the week's tile, but the plan's own day still waits (ADR 130).
  const planWeek = weekTile(main, new Date(), goals, planDays);
  const openStats = () => router.navigate("/stats");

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
      {draft ? null : <SettingsChangedCard />}

      {draft ? (
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <PulseDot color="#fbbf24" />
            <Text style={[styles.label, { color: c.textSub }]}>Trening w toku</Text>
          </View>
          <ActiveCard workout={draft} onPress={open} />
        </View>
      ) : doneToday ? (
        <View testID="done-today" style={[styles.section, styles.done, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.label, { color: c.textSub }]}>Dzisiejszy trening</Text>
          <Text style={[styles.doneTitle, display(800, true), { color: c.text }]}>Zrobiony</Text>
          {lastDone ? (
            <Text style={[styles.doneNext, tabularNums, { color: c.textMuted }]}>
              {[lastDone.workoutName, lastDone.durationSeconds && fmtDuration(lastDone.durationSeconds), `${doneSets} ${setsWord(doneSets)}`].filter(Boolean).join(" · ")}
            </Text>
          ) : null}
          {active && nextPlan ? <Text style={[styles.doneNext, { color: c.textMuted }]}>Następnym razem: {dayTitle(nextPlan)}</Text> : null}
          {lastDone ? (
            <Pressable accessibilityRole="button" testID="open-done" hitSlop={HIT_SLOP_Y} style={styles.look} onPress={() => open(lastDone.id)}>
              <Text style={[styles.lookText, { color: c.a2 }]}>Zobacz, jak poszło</Text>
            </Pressable>
          ) : null}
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
          <TodayPlan group={active} workouts={workouts} label={cards[0]?.kind === "break" ? "Dobrze, że jesteś" : planWeek.done >= planWeek.goal ? "Następny trening" : undefined} onOthers={() => setShowingDays(true)} testIDPrefix="quick-plan" onStart={startPlan} />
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

      {cards.map((card, i) => <DayCard key={i} card={card} now={new Date()} unit={statsUnit} onOpenExercise={(id) => router.push({ pathname: "/stats-exercise", params: { id } })} onOpenStats={openStats} />)}
      {weighing ? <BodyWeightDialog date={today} initialKg={weightOn(weights, today)?.kg ?? null} onClose={() => setWeighing(false)} /> : null}

      <View testID="start-tiles" style={styles.tiles}>
        <StartTile testID="tile-week" label="Ten tydzień" text={week.text} onPress={openStats}>
          <View style={styles.bars}>
            {Array.from({ length: week.goal }, (_, i) => <View key={i} style={[styles.bar, { backgroundColor: i < week.done ? c.a1 : c.surface3 }]} />)}
          </View>
        </StartTile>
        <ArticleCard listOnly={!!draft} />
        {tracking && !weights.some((e) => e.date === today) ? <StartTile testID="weight-due" icon="scale" label={lastKg ? `Ostatnio ${formatNumber(lastKg)} kg` : "Waga"} text="Dodaj dzisiejszą wagę" onPress={() => setWeighing(true)} /> : null}
      </View>
      {draft ? null : <ExtraWorkouts rows={extraRows} testIDPrefix="quick-plan" onStart={startPlan} />}
      </Stagger>
      {active ? (
        <Modal isOpen={showingDays} onClose={() => setShowingDays(false)} title="Inny dzień planu" subtitle="Stuknięcie zaczyna trening" maxWidth="sm" scroll onDismiss={onDismiss}>
          <OtherDays
            group={active}
            workouts={workouts}
            testIDPrefix="quick-plan"
            onStart={(day) => openAfterClose(() => startPlan(day))}
          />
        </Modal>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75, marginBottom: 16 },
  section: { marginBottom: 24 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  list: { gap: 10 },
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
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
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
  look: { minHeight: 36, justifyContent: "center", alignSelf: "flex-start", marginTop: 4 },
  lookText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
  bars: { flexDirection: "row", gap: 6, alignSelf: "stretch" },
  bar: { flex: 1, height: 8, borderRadius: 4 },
});
