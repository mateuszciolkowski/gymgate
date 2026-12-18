import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { getAllStats, ExerciseRow } from "@/db/repositories";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { formatNumber } from "@/domain/numberFormat";
import { ExercisePhotoButton } from "@/features/workouts/ExercisePhotoButton";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { CardBand, Icon } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";
import { EquipmentBadge } from "./EquipmentBadge";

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

export const Card = memo(function Card({
  exercise: e,
  mode,
  stats,
  summary,
  onSelect,
}: {
  exercise: ExerciseRow;
  mode: "select" | "manage";
  stats?: Stats;
  /** What was logged in the last workout ("60 kg × 8 × 3", #340); shown in place of the stats line. */
  summary?: string;
  onSelect?: (id: string) => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const own = e.creatorUserId != null && e.creatorUserId !== "1";
  const body = (
    <>
      <CardBand />
      <View style={styles.cardTop}>
        <View style={styles.nameRow}>
          {own ? (
            <View style={styles.ownIcon}>
              <Icon name="user" color={c.a2} />
            </View>
          ) : null}
          <View style={styles.nameWrap}>
            <Text style={[styles.cardName, display(700, true), { color: c.text }]}>{e.name}</Text>
            <EquipmentBadge equipment={e.equipment} testID={`exercise-equipment-${e.id}`} />
          </View>
        </View>
        <View style={styles.actions}>
          <ExercisePhotoButton photos={e.photos} exerciseName={e.name} thumbnail size={44} />
          {mode === "select" ? (
            <View style={[styles.action, { backgroundColor: c.btnBg }]}>
              <Icon name="plusLines" size={14} color={c.onAccent} />
            </View>
          ) : (
            <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
          )}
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
          {e.description}
        </Text>
      ) : null}
      {summary ? (
        <View style={[styles.stats, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Text style={[styles.statText, tabularNums, { color: c.textMuted }]}>
            Ostatnio: <Text style={[styles.statValue, { color: c.text }]}>{summary}</Text>
          </Text>
        </View>
      ) : stats ? (
        <View style={[styles.stats, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Text style={[styles.statText, tabularNums, { color: c.textMuted }]}>
            Ostatnio:{" "}
            <Text style={[styles.statValue, { color: c.text }]}>
              {formatNumber(stats.lastWeight)} kg × {stats.lastReps}
            </Text>
          </Text>
          <View style={[styles.statDivider, { backgroundColor: c.border }]} />
          <Text style={[styles.statText, tabularNums, { color: c.textMuted }]}>
            Rekord:{" "}
            <Text style={[styles.statValue, { color: c.a2 }]}>
              {formatNumber(stats.maxWeight)} kg × {stats.maxWeightReps}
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
