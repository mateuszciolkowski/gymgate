import { noDashes } from "@/domain/plainText";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { getAllStats, ExerciseRow } from "@/db/repositories";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { exerciseResult } from "@/domain/exerciseResult";
import { timedResult, timeText, type TimedStats } from "@/domain/timedSets";
import { equipmentLabel } from "@/domain/muscles";
import { ExercisePhotoButton } from "@/features/workouts/ExercisePhotoButton";
import { cardShape, groupedRow, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { CardBand, Icon } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";
import { EquipmentBadge } from "./EquipmentBadge";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { weightText } from "@/domain/weightUnit";

type Stats = ReturnType<typeof getAllStats>[number];

/** Filter button of the exercise list. */
export function Pill({
  label,
  active,
  icon,
  onPress,
  testID,
}: {
  label: string;
  /** Shows that it opens a list. */
  icon?: boolean;
  active: boolean;
  onPress: () => void;
  testID: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable hitSlop={HIT_SLOP_Y}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      testID={testID}
      onPress={onPress}
      style={[
        styles.pill,
        { backgroundColor: active ? c.surface : c.surface2, borderColor: active ? c.a1 : c.border },
      ]}
    >
      <Text style={[styles.pillText, { color: active ? c.a2 : c.textSub }]}>{label}</Text>
      {icon ? <Icon name="chevronDown" size={12} strokeWidth={2.5} color={active ? c.a2 : c.textSub} /> : null}
    </Pressable>
  );
}

/** A small person before the name of an exercise somebody added, nothing for the built-in ones. */
function OwnIcon({ exercise }: { exercise: ExerciseRow }) {
  const { theme } = useTheme();
  if (exercise.creatorUserId == null || exercise.creatorUserId === "1") return null;
  return (
    <View style={styles.ownIcon}>
      <Icon name="user" color={theme.colors.a2} />
    </View>
  );
}

/**
 * One line of the Ćwiczenia tab (ADR 078, PWA ExerciseRow): photo, name, body part and equipment, the last result and the
 * record. The photo is a button of its own next to the row's button, not inside it.
 */
export const ExerciseLine = memo(function ExerciseLine({
  exercise: e,
  stats,
  times,
  first,
  last,
  onSelect,
}: {
  exercise: ExerciseRow;
  stats?: Stats;
  /** Results in time (ADR 128), shown in place of `stats`. */
  times?: TimedStats;
  /** Place in its section's card. */
  first: boolean;
  last: boolean;
  onSelect?: (id: string) => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const unit = useStatsUnit();
  const result = times ? timedResult(times, unit) : stats?.lastReps ? exerciseResult(stats, unit) : undefined;
  const about = [mainPartLabels(e).join(", "), e.equipment && equipmentLabel(e.equipment)].filter(Boolean).join(" · ");
  const record = result?.record ? (result.isRecord ? "to Twój rekord" : result.record) : null;
  return (
    <View style={[styles.line, groupedRow(theme, first, last), { backgroundColor: c.surface, borderColor: c.border }]}>
      {e.photos && e.photos.length > 0 ? (
        <View style={styles.linePhoto}>
          <ExercisePhotoButton photos={e.photos} exerciseName={e.name} thumbnail size={44} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[e.name, about, result?.last, record].filter(Boolean).join(", ")}
        testID={`exercise-${e.id}`}
        onPress={() => onSelect?.(e.id)}
        style={styles.lineButton}
      >
        {e.photos && e.photos.length > 0 ? null : (
          <View style={[styles.noPhoto, { backgroundColor: c.surface2 }]}>
            <Icon name="dumbbell" size={20} color={c.textMuted} />
          </View>
        )}
        <View style={styles.lineMain}>
          <View style={styles.lineName}>
            <OwnIcon exercise={e} />
            <Text numberOfLines={2} style={[styles.lineTitle, display(700, true), { color: c.text }]}>{e.name}</Text>
          </View>
          <Text numberOfLines={1} testID={`exercise-about-${e.id}`} style={[styles.lineAbout, { color: c.textMuted }]}>{about}</Text>
        </View>
        {result ? (
          <View style={styles.lineResult}>
            <Text style={[styles.lineLast, tabularNums, { color: c.text }]}>{result.last}</Text>
            {record ? <Text style={[styles.lineRecord, tabularNums, { color: result.isRecord ? c.a2 : c.textMuted }]}>{record}</Text> : null}
          </View>
        ) : null}
      </Pressable>
    </View>
  );
});

/** A card of the exercise picker; a tap picks it. */
export const Card = memo(function Card({
  exercise: e,
  stats,
  times,
  summary,
  onSelect,
}: {
  exercise: ExerciseRow;
  stats?: Stats;
  times?: TimedStats;
  /** What was logged in the last workout ("60 kg × 8 × 3", #340); shown in place of the stats line. */
  summary?: string;
  onSelect?: (id: string) => void;
}) {
  const unit = useStatsUnit();
  const { theme, display } = useTheme();
  const c = theme.colors;
  const body = (
    <>
      <CardBand />
      <View style={styles.cardTop}>
        <View style={styles.nameRow}>
          <OwnIcon exercise={e} />
          <View style={styles.nameWrap}>
            <Text style={[styles.cardName, display(700, true), { color: c.text }]}>{e.name}</Text>
            <EquipmentBadge equipment={e.equipment} testID={`exercise-equipment-${e.id}`} />
          </View>
        </View>
        <View style={styles.actions}>
          <ExercisePhotoButton photos={e.photos} exerciseName={e.name} thumbnail size={44} />
          <View style={[styles.action, { backgroundColor: c.btnBg }]}>
            <Icon name="plusLines" size={14} color={c.onAccent} />
          </View>
        </View>
      </View>
      <View style={styles.tags}>
        {mainPartLabels(e).map((p) => (
          <Text key={p} style={[styles.tag, { color: c.tagText, backgroundColor: c.tagBg, borderRadius: theme.radii.sm }]}>
            {p}
          </Text>
        ))}
      </View>
      {e.description ? (
        <Text numberOfLines={2} style={[styles.description, { color: c.textMuted }]}>
          {noDashes(e.description)}
        </Text>
      ) : null}
      {summary ? (
        <View style={[styles.stats, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Text style={[styles.statText, styles.statValue, tabularNums, { color: c.text }]}>{summary}</Text>
        </View>
      ) : times || stats?.lastReps ? (
        <View style={[styles.stats, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Text style={[styles.statText, tabularNums, { color: c.textMuted }]}>
            Ostatnio:{" "}
            <Text style={[styles.statValue, { color: c.text }]}>
              {times ? timeText(times.last, unit) : `${weightText(stats!.lastWeight, unit)} × ${stats!.lastReps}`}
            </Text>
          </Text>
          <View style={[styles.statDivider, { backgroundColor: c.border }]} />
          <Text style={[styles.statText, tabularNums, { color: c.textMuted }]}>
            Rekord:{" "}
            <Text style={[styles.statValue, { color: c.a2 }]}>
              {times ? timeText(times.best, unit) : `${weightText(stats!.maxWeight, unit)} × ${stats!.maxWeightReps}`}
            </Text>
          </Text>
        </View>
      ) : null}
    </>
  );
  const cardStyle = [
    styles.card,
    cardShape(theme),
    { backgroundColor: c.surface, borderColor: c.border },
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={e.name}
      testID={`exercise-${e.id}`}
      onPress={() => onSelect?.(e.id)}
      style={cardStyle}
    >
      {body}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pill: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1 },
  pillText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  line: { flexDirection: "row", alignItems: "center" },
  linePhoto: { marginLeft: 12 },
  noPhoto: { width: 44, height: 44, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  lineButton: { flex: 1, minHeight: 66, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  lineMain: { flex: 1, minWidth: 0 },
  lineName: { flexDirection: "row", alignItems: "flex-start" },
  lineTitle: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 20 },
  lineAbout: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  lineResult: { flexShrink: 0, alignItems: "flex-end" },
  lineLast: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
  lineRecord: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  card: { padding: 16 },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  nameRow: { flex: 1, flexDirection: "row", alignItems: "flex-start" },
  ownIcon: { marginRight: 6, marginTop: 4 },
  nameWrap: { flex: 1, gap: 4 },
  cardName: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: "row", gap: 6, marginLeft: 8 },
  action: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  tag: {
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  description: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 19.5, marginBottom: 8 },
  stats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
  },
  statText: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  statValue: { fontFamily: fonts.dmSans[700] },
  statDivider: { width: 1, height: 12 },
});
