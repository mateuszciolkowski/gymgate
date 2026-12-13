import { useIsFocused } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { memo, useCallback, useMemo, useState, type ReactNode } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAllStats, getProfile, type ExerciseRow } from "@/db/repositories";
import type { Db } from "@/db/types";
import { filterExercises, groupLabel, splitRecent } from "@/domain/exerciseFilter";
import { MUSCLE_GROUPS } from "@/domain/muscleGroups";
import { useExercises } from "@/features/workouts/queries";
import { ExercisePhotoButton } from "@/features/workouts/ExercisePhotoButton";
import { useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { FilterChip, Icon, Modal, useBarClearance } from "@/ui";
import { formatNumber } from "@/domain/numberFormat";
import { HIT_SLOP, HIT_SLOP_Y } from "@/ui/touch";

type Stats = ReturnType<typeof getAllStats>[number];

interface Props {
  mode: "select" | "manage";
  /** Rendered above the search box (screen title row). */
  header?: ReactNode;
  excludeIds?: ReadonlySet<string>;
  onSelect?: (id: string) => void;
  onEdit?: (e: ExerciseRow) => void;
  onDelete?: (e: ExerciseRow) => void;
  /** Bottom padding under the last card (floating bar, safe area). */
  bottomPadding?: number;
}

function Pill({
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

const Card = memo(function Card({
  exercise: e,
  mode,
  stats,
  canEdit,
  onSelect,
  onEdit,
  onDelete,
}: {
  exercise: ExerciseRow;
  mode: "select" | "manage";
  stats?: Stats;
  canEdit: boolean;
  onSelect?: (id: string) => void;
  onEdit?: (e: ExerciseRow) => void;
  onDelete?: (e: ExerciseRow) => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const own = e.creatorUserId != null && e.creatorUserId !== "1";
  const body = (
    <>
      <View style={styles.cardTop}>
        <View style={styles.nameRow}>
          {own ? (
            <View style={styles.ownIcon}>
              <Icon name="user" color={c.a2} />
            </View>
          ) : null}
          <Text style={[styles.cardName, { color: c.text }]}>{e.name}</Text>
        </View>
        <View style={styles.actions}>
          <ExercisePhotoButton photos={e.photos} exerciseName={e.name} />
          {mode === "select" ? (
            <View style={[styles.action, { backgroundColor: c.btnBg }]}>
              <Icon name="plusLines" size={14} color="#ffffff" />
            </View>
          ) : canEdit ? (
            <>
              <Pressable
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Edytuj ćwiczenie"
                testID={`exercise-edit-${e.id}`}
                onPress={() => onEdit?.(e)}
                style={[styles.action, { backgroundColor: c.surface2 }]}
              >
                <Icon name="pencil" size={13} strokeWidth={1.8} color={c.textSub} />
              </Pressable>
              <Pressable
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Usuń ćwiczenie"
                testID={`exercise-delete-${e.id}`}
                onPress={() => onDelete?.(e)}
                style={[styles.action, { backgroundColor: c.surface2 }]}
              >
                <Icon name="bin" size={13} strokeWidth={1.8} color={c.textMuted} />
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
      <View style={styles.tags}>
        {e.muscleGroups.map((g) => (
          <Text key={g} style={[styles.tag, { color: c.tagText, backgroundColor: c.tagBg }]}>
            {groupLabel(g)}
          </Text>
        ))}
      </View>
      {e.description ? (
        <Text numberOfLines={2} style={[styles.description, { color: c.textMuted }]}>
          {e.description}
        </Text>
      ) : null}
      {stats ? (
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
    {
      backgroundColor: c.surface,
      borderColor: c.border,
      boxShadow: toBoxShadow(theme.shadow),
    },
  ];
  return mode === "select" ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={e.name}
      testID={`exercise-${e.id}`}
      onPress={() => onSelect?.(e.id)}
      style={cardStyle}
    >
      {body}
    </Pressable>
  ) : (
    <View testID={`exercise-${e.id}`} style={cardStyle}>
      {body}
    </View>
  );
});

/** PWA ExerciseList: search, filters, the last used exercises and the rest A-Z. One component for the tab and the picker. */
export function ExerciseList({
  mode,
  header,
  excludeIds,
  onSelect,
  onEdit,
  onDelete,
  bottomPadding,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { userId } = useDb();
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const focused = useIsFocused();
  const all = useExercises(focused);
  const stats = useDbQuery(
    useCallback((db: Db) => new Map(getAllStats(db).map((s) => [s.exerciseId, s])), []),
    focused,
  );
  const isAdmin = useDbQuery(useCallback((db: Db) => getProfile(db)?.isAdmin ?? false, []));
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | undefined>();
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  const list = useMemo(() => {
    const filtered = filterExercises(all, { userId, query, group, onlyMine, excludeIds });
    // Search results stay one list, best read A-Z.
    const { recent, rest } = query.trim()
      ? { recent: [], rest: filtered }
      : splitRecent(filtered, new Map([...stats].map(([id, s]) => [id, s.lastWorkoutDate])));
    return [
      ...recent.map((e, i) => ({ e, section: i === 0 ? "Ostatnio używane" : undefined })),
      ...rest.map((e, i) => ({ e, section: i === 0 && recent.length > 0 ? "Pozostałe" : undefined })),
    ];
  }, [all, userId, query, group, onlyMine, excludeIds, stats]);
  const pickGroup = (value: string | undefined) => {
    setGroup(value);
    setGroupsOpen(false);
  };
  const select = useCallback(
    (id: string) => {
      Keyboard.dismiss();
      onSelect?.(id);
    },
    [onSelect],
  );

  const top = (
    <View>
      {header}
      <View style={[styles.section, { borderBottomColor: c.border }]}>
        <View style={[styles.search, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Icon name="search" color={c.textMuted} />
          <TextInput
            testID={mode === "select" ? "picker-search" : "exercise-search"}
            value={query}
            onChangeText={setQuery}
            placeholder="Szukaj ćwiczenia..."
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            autoCorrect={false}
            style={[styles.searchInput, { color: c.text }]}
          />
          {query ? (
            <Pressable hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Wyczyść"
              testID="exercise-search-clear"
              onPress={() => setQuery("")}
            >
              <Text style={[styles.clear, { color: c.textMuted }]}>✕</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <View
        style={[styles.section, styles.pills, { borderBottomColor: c.border, paddingVertical: 10 }]}
      >
        <Pill
          testID="exercise-group"
          label={group ? `Partia: ${groupLabel(group)}` : "Partia"}
          active={!!group}
          icon
          onPress={() => {
            Keyboard.dismiss();
            setGroupsOpen(true);
          }}
        />
        {mode === "manage" ? (
          <Pill testID="exercise-filter-mine" label="Moje własne" active={onlyMine} onPress={() => setOnlyMine((v) => !v)} />
        ) : null}
      </View>
      <Modal isOpen={groupsOpen} onClose={() => setGroupsOpen(false)} title="Partia">
        <ScrollView style={styles.groupsScroll} contentContainerStyle={styles.groups}>
          <FilterChip testID="exercise-group-all" label="Wszystkie" isActive={!group} onPress={() => pickGroup(undefined)} />
          {MUSCLE_GROUPS.map((g) => (
            <FilterChip key={g.value} testID={`exercise-group-${g.value}`} label={g.label} isActive={group === g.value} onPress={() => pickGroup(g.value)} />
          ))}
        </ScrollView>
      </Modal>
      <View style={{ height: 16 }} />
    </View>
  );

  return (
    <FlashList
      style={{ backgroundColor: mode === "manage" ? c.bg : c.surface }}
      data={list}
      keyExtractor={(row) => row.e.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingBottom: (bottomPadding ?? clearance) + (mode === "select" ? insets.bottom : 0),
      }}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      ListHeaderComponent={top}
      ListEmptyComponent={
        <Text style={[styles.none, { color: c.textMuted }]}>
          {mode === "select" && excludeIds && excludeIds.size > 0 && !query.trim() && !group
            ? "Wszystkie ćwiczenia zostały już dodane"
            : "Nie znaleziono ćwiczeń"}
        </Text>
      }
      renderItem={({ item: { e, section } }) => (
        <View style={styles.cardWrap}>
          {section ? <Text accessibilityRole="header" style={[styles.sectionLabel, { color: c.textSub }]}>{section}</Text> : null}
          <Card
            exercise={e}
            mode={mode}
            stats={stats.get(e.id)}
            canEdit={isAdmin || e.creatorUserId === userId}
            onSelect={select}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, padding: 0, fontFamily: fonts.dmSans[400], fontSize: 14 },
  clear: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1 },
  pillText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  groupsScroll: { flexGrow: 0 },
  groups: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  sectionLabel: { fontFamily: fonts.dmSans[700], fontSize: 11, lineHeight: 16.5, letterSpacing: 0.55, textTransform: "uppercase", marginTop: 4, marginBottom: 10 },
  none: {
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: "center",
    paddingVertical: 48,
  },
  cardWrap: { paddingHorizontal: 20 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  nameRow: { flex: 1, flexDirection: "row", alignItems: "flex-start" },
  ownIcon: { marginRight: 6, marginTop: 4 },
  cardName: { flex: 1, fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 22 },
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
    fontSize: 10,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: "uppercase",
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
