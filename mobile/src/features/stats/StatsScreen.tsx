import { useIsFocused, useRouter } from "expo-router";
import { useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Icon, tourTarget, useBarClearance, useTourReveal } from "@/ui";
import type { IconName } from "@/ui/icons";
import { useStats } from "./queries";
import { WeeklyChartsCard } from "./WeeklyChartsCard";
import { LiftedButton } from "./LiftedButton";
import { MusclesCard } from "./MusclesCard";
import { FirstWeekCard } from "@/features/workouts/FirstWeekCard";
import { StreakButton } from "./StreakButton";
import { HIT_SLOP_Y } from "@/ui/touch";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { timeText } from "@/domain/timedSets";
import { weightText, type WeightUnit } from "@/domain/weightUnit";

/** Statistics tab (PWA StatsScreen): overview tiles, records / current toggle, list of exercises. */
/** "60 kg", or "12 powt." for a set without load, where "0 kg" would say nothing (ADR 039). */
const loadText = (weight: string, reps: number, unit: WeightUnit) => (Number(weight) > 0 ? weightText(weight, unit) : `${reps} powt.`);

export function StatsScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const unit = useStatsUnit();
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const { overview, streak, weeks, stats, times, mostReps, current, names, muscles, muscleSets, workouts } = useStats(useIsFocused());
  const [showCurrent, setShowCurrent] = useState(false);

  // Before the first finished workout there is nothing to count (ADR 141).
  const empty = stats.length === 0 && !workouts.some((w) => w.status === "COMPLETED");
  const list = useMemo(
    () =>
      showCurrent
        ? [...stats].sort(
            (a, b) =>
              Number(current.get(b.exerciseId)?.weight ?? 0) -
              Number(current.get(a.exerciseId)?.weight ?? 0),
          )
        : stats,
    [stats, current, showCurrent],
  );
  const cards: Array<{ label: string; value: number; sub: string; icon: IconName; hi?: boolean }> =
    [
      {
        label: "Ostatni miesiąc",
        value: overview.workoutsLastMonth,
        sub: "treningów",
        icon: "statFlame",
        hi: true,
      },
      { label: "Ostatni rok", value: overview.workoutsLastYear, sub: "treningów", icon: "statBars" },
      { label: "Łącznie", value: overview.totalSets, sub: "wykonanych serii", icon: "statLines" },
    ];

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useTourReveal("weights", () => scroll.current?.scrollToEnd());

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 24, paddingBottom: clearance },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
          Statystyki
        </Text>
      </View>

      <View {...tourTarget("streak")}>
        <StreakButton streak={streak} weeks={weeks} />
      </View>

      {empty ? <FirstWeekCard onStart={workouts.some((w) => w.status === "DRAFT") ? undefined : () => router.push("/workout-new")} /> : <>
      <View style={styles.grid}>
        {cards.map((card) => (
          <View
            key={card.label}
            testID={`stat-card-${card.label}`}
            style={[
              styles.card,
              cardShape(theme),
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <View style={styles.cardTop}>
              <Text numberOfLines={1} style={[styles.cardLabel, { color: c.textMuted }]}>
                {card.label}
              </Text>
              <View style={[styles.iconBox, { backgroundColor: card.hi ? c.tagBg : c.surface2 }]}>
                <Icon name={card.icon} size={15} color={card.hi ? c.a2 : c.textSub} />
              </View>
            </View>
            <Text
              numberOfLines={1}
              style={[styles.cardValue, display(900), { color: c.text }, tabularNums]}
            >
              {card.value}
            </Text>
            <Text numberOfLines={1} style={[styles.cardSub, { color: c.textMuted }]}>
              {card.sub}
            </Text>
          </View>
        ))}
      </View>

      <LiftedButton workouts={workouts} unit={unit} />

      <WeeklyChartsCard muscles={muscleSets} />

      <MusclesCard loads={muscles} />

      <View style={styles.toggleRow}>
        <Text style={[styles.toggleTitle, { color: c.text }]}>
          {showCurrent ? "Obecne ciężary" : "Twoje rekordy"}
        </Text>
        <View style={[styles.toggle, { backgroundColor: c.surface2, borderColor: c.border }]}>
          {([false, true] as const).map((cur) => (
            <Pressable hitSlop={HIT_SLOP_Y}
              key={String(cur)}
              accessibilityRole="button"
              accessibilityState={{ selected: showCurrent === cur }}
              testID={cur ? "stats-mode-current" : "stats-mode-records"}
              onPress={() => setShowCurrent(cur)}
              style={[
                styles.toggleBtn,
                showCurrent === cur && {
                  backgroundColor: c.surface,
                  boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                },
              ]}
            >
              <Text
                style={[styles.toggleText, { color: showCurrent === cur ? c.text : c.textMuted }]}
              >
                {cur ? "Aktualne" : "Rekordy"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

        <View style={styles.list}>
          {list.map((s) => {
            const cur = current.get(s.exerciseId);
            const time = times.get(s.exerciseId);
            const hasData = !showCurrent || !!cur || !!time;
            const weight = time ? timeText(showCurrent ? time.last : time.best, unit) : showCurrent ? (cur ? loadText(cur.weight, cur.reps, unit) : "brak") : loadText(s.maxWeight, mostReps.get(s.exerciseId) ?? s.maxWeightReps, unit);
            return (
              <Pressable
                key={s.exerciseId}
                accessibilityRole="button"
                testID={`stat-row-${s.exerciseId}`}
                onPress={() =>
                  router.push({ pathname: "/stats-exercise", params: { id: s.exerciseId } })
                }
                style={[
                  styles.row,
                  cardShape(theme),
                  {
                    backgroundColor: c.surface,
                    borderColor: c.border,
                    opacity: hasData ? 1 : 0.5,
                  },
                ]}
              >
                <Text numberOfLines={1} style={[styles.rowName, { color: c.text }]}>
                  {names.get(s.exerciseId) ?? "Ćwiczenie"}
                </Text>
                <View style={styles.rowRight}>
                  <Text
                    style={[styles.rowWeight, { color: showCurrent ? c.text : c.a2 }, tabularNums]}
                  >
                    {weight}
                  </Text>
                  <View style={[styles.chevron, { backgroundColor: c.surface2 }]}>
                    <Icon name="chevronRight" size={12} strokeWidth={2.5} color={c.textMuted} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </>}

      {/* "Moje maszyny" (ADR 165) and "Ciężary na siłowniach" (#335): quiet rows under the list since #401 (PWA StatsScreen). */}
      <Pressable accessibilityRole="button" testID="open-my-machines" hitSlop={HIT_SLOP_Y} onPress={() => router.push("/my-machines")} style={styles.gymWeights}>
        <View style={styles.gymWeightsText}>
          <Text style={[styles.gymWeightsTitle, { color: c.textSub }]}>Moje maszyny</Text>
          <Text style={[styles.gymWeightsHint, { color: c.textMuted }]}>Nazwy, zdjęcia i wyniki na każdej maszynie</Text>
        </View>
        <Icon name="chevronRight" size={14} strokeWidth={2} color={c.textMuted} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        {...tourTarget("weights")}
        testID="open-gym-weights"
        hitSlop={HIT_SLOP_Y}
        onPress={() => router.push("/gym-weights")}
        style={[styles.gymWeights, styles.nextRow]}
      >
        <View style={styles.gymWeightsText}>
          <Text style={[styles.gymWeightsTitle, { color: c.textSub }]}>Ciężary na siłowniach</Text>
          <Text style={[styles.gymWeightsHint, { color: c.textMuted }]}>Ostatnie ciężary na każdej siłowni i maszynie</Text>
        </View>
        <Icon name="chevronRight" size={14} strokeWidth={2} color={c.textMuted} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  header: { marginBottom: 24 },
title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 24 },
  card: { flexGrow: 1, flexBasis: "45%", minWidth: 0, borderRadius: 16, borderWidth: 1, padding: 14 },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  cardLabel: {
    flexShrink: 1,
    paddingRight: 4,
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
  },
  iconBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cardValue: { fontFamily: pwaBarlow[900], fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
  cardSub: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18, marginTop: 2 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  toggleTitle: {
    flexShrink: 1,
    fontFamily: fonts.dmSans[700],
    fontSize: 13,
    lineHeight: 19.5,
    letterSpacing: -0.13,
  },
  toggle: { flexDirection: "row", padding: 2, borderRadius: 12, borderWidth: 1 },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  toggleText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  list: { gap: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  rowName: {
    flex: 1,
    paddingRight: 12,
    fontFamily: fonts.dmSans[600],
    fontSize: 14,
    lineHeight: 21,
  },
  rowRight: { flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 0 },
  rowWeight: {
    fontFamily: fonts.dmSans[700],
    fontVariant: ["tabular-nums"],
    fontSize: 15,
    lineHeight: 22.5,
  },
  chevron: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  gymWeights: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 24, paddingHorizontal: 4, paddingVertical: 8, minHeight: 44 },
  nextRow: { marginTop: 8 },
  gymWeightsText: { flex: 1, minWidth: 0 },
  gymWeightsTitle: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19 },
  gymWeightsHint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
