import { FlashList } from "@shopify/flash-list";
import { useIsFocused, useRouter } from "expo-router";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createWorkout,
  deletePlan,
  duplicatePlan,
  getProfile,
  listAllPlans,
  setPlanFavorite,
} from "@/db/repositories";
import type { Db } from "@/db/types";
import {
  canEditPlan,
  exerciseCountLabel,
  planMuscles,
  planTabs,
  visiblePlans,
  type PlanListTab,
  type PlanSort,
} from "@/domain/planList";
import { bodyPartLabel } from "@/domain/muscles";
import { groupPlanVersions } from "@/domain/planVersions";
import type { WorkoutPlan } from "@/domain/types";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { Button, guardWrite, Icon, IconButton, showToast, useBarClearance } from "@/ui";
import { useActiveWorkout } from "@/features/workouts/queries";
import { UndoToast } from "@/features/workouts/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/useUndoableSetDelete";
import { clearDraft } from "./draftStore";
import { HIT_SLOP, HIT_SLOP_Y } from "@/ui/touch";
import { planLabel } from "@/domain/workoutDates";

const TABS: { id: PlanListTab; label: string }[] = [
  { id: "favorites", label: "Ulubione" },
  { id: "mine", label: "Moje" },
  { id: "builtin", label: "Gotowe" },
  { id: "community", label: "Społeczność" },
];
const SORTS: [PlanSort, string][] = [
  ["az", "A–Z"],
  ["za", "Z–A"],
  ["newest", "Najnowsze"],
  ["oldest", "Najstarsze"],
];

interface CardProps {
  plan: WorkoutPlan;
  isOwner: boolean;
  canEdit: boolean;
  onEdit: (p: WorkoutPlan) => void;
  onStart: (p: WorkoutPlan) => void;
  onDelete: (p: WorkoutPlan) => void;
  onDuplicate: (p: WorkoutPlan) => void;
  onFavorite: (p: WorkoutPlan) => void;
}

const PlanCard = memo(function PlanCard({
  plan,
  isOwner,
  canEdit,
  onEdit,
  onStart,
  onDelete,
  onDuplicate,
  onFavorite,
}: CardProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [expanded, setExpanded] = useState(false);
  const muscles = planMuscles(plan);
  return (
    <View
      testID={`plan-${plan.id}`}
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.borderMed, borderRadius: theme.radii.lg, boxShadow: toBoxShadow(theme.cardShadow) },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        testID={`plan-toggle-${plan.id}`}
        onPress={() => setExpanded((v) => !v)}
      >
        <View style={styles.cardTop}>
          <View style={styles.flex}>
            <Text numberOfLines={2} style={[styles.name, display(700, true), { color: c.text }]}>
              {plan.name}
            </Text>
            <Text style={[styles.meta, { color: c.textMuted }]}>
              {exerciseCountLabel(plan.items.length)}
              {plan.isPublic ? <Text style={{ color: c.a1 }}>{"  "}• Publiczny</Text> : null}
              {plan.shortName && plan.shortName !== plan.name ? `  • Skrót: ${plan.shortName}` : null}
            </Text>
          </View>
          <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }], marginTop: 3 }}>
            <Icon name="chevronDown" size={16} strokeWidth={2.5} color={c.textMuted} />
          </View>
        </View>
        {muscles.length > 0 ? (
          <View style={styles.tags}>
            {muscles.map((m) => (
              <Text
                key={m}
                style={[
                  styles.tag,
                  { color: c.textSub, backgroundColor: c.surface2, borderColor: c.border },
                ]}
              >
                {bodyPartLabel(m)}
              </Text>
            ))}
          </View>
        ) : null}
      </Pressable>

      {expanded && plan.items.length > 0 ? (
        <View testID={`plan-items-${plan.id}`} style={[styles.items, { borderTopColor: c.border }]}>
          {plan.items.map((item, i) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={[styles.itemNo, { color: c.textMuted }]}>{i + 1}.</Text>
              <View style={styles.itemBody}>
                <Text style={[styles.itemName, { color: c.textSub }]}>{item.exercise.name}</Text>
                {item.alternatives?.length ? (
                  <Text testID={`plan-item-alts-${item.id}`} style={[styles.itemAlts, { color: c.textMuted }]}>
                    Zamiennie: {item.alternatives.map((a) => a.name).join(", ")}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <Button
        testID={`plan-start-${plan.id}`}
        fullWidth
        onPress={() => onStart(plan)}
        style={styles.start}
      >
        Rozpocznij trening
      </Button>

      <View style={styles.actions}>
        {canEdit ? (
          <Button variant="secondary" size="sm" testID={`plan-edit-${plan.id}`} onPress={() => onEdit(plan)} style={styles.wide}>
            Edytuj
          </Button>
        ) : null}
        {!isOwner ? (
          <Button
            variant="secondary"
            size="sm"
            accessibilityLabel="Duplikuj do moich"
            testID={`plan-duplicate-${plan.id}`}
            onPress={() => onDuplicate(plan)}
            style={styles.wide}
          >
            Duplikuj
          </Button>
        ) : null}
        <IconButton
          label={plan.isFavorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}
          size={38}
          testID={`plan-favorite-${plan.id}`}
          onPress={() => onFavorite(plan)}
        >
          <Text style={{ color: plan.isFavorite ? c.a1 : c.textMuted, fontSize: 18 }}>
            {plan.isFavorite ? "★" : "☆"}
          </Text>
        </IconButton>
        {canEdit ? (
          <IconButton label="Usuń plan" size={38} testID={`plan-delete-${plan.id}`} onPress={() => onDelete(plan)}>
            <Icon name="bin" size={15} color={c.error} />
          </IconButton>
        ) : null}
      </View>
    </View>
  );
});

/** Plans tab (PWA PlansScreen): tabs, fuzzy search, sort, cards with edit / delete / duplicate / favorite. */
export function PlansScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const act = useAction();
  const { userId } = useDb();
  const allPlans = useDbQuery(useCallback((db: Db) => listAllPlans(db), []), useIsFocused());
  // The plan disappears at once and is deleted when "Cofnij" goes away (ADR 023), like a set in a workout.
  const { pending, request, undo } = useUndoableSetDelete((p) => guardWrite(() => act((ctx) => deletePlan(ctx, p.id))));
  const plans = useMemo(() => (pending ? allPlans.filter((p) => p.id !== pending.id) : allPlans), [allPlans, pending]);
  const remove = useCallback((p: WorkoutPlan) => request({ id: p.id }), [request]);
  const isAdmin = useDbQuery(useCallback((db: Db) => getProfile(db)?.isAdmin ?? false, []));
  const active = useActiveWorkout();
  const [tab, setTab] = useState<PlanListTab>("favorites");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PlanSort>("az");
  const [showSort, setShowSort] = useState(false);

  const tabbed = useMemo(() => planTabs(plans, userId), [plans, userId]);
  const found = useMemo(() => visiblePlans(tabbed[tab], search, sort), [tabbed, tab, search, sort]);
  // Heads of the version groups whose older versions are open (#338).
  const [openOlder, setOpenOlder] = useState<ReadonlySet<string>>(new Set());
  const toggleOlder = useCallback(
    (id: string) =>
      setOpenOlder((prev) => {
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );
  // Built-in plans come in versions ("… - v1" to "… - v4"): only the newest shows, the older ones sit under a toggle (#338).
  const list = useMemo<ListRow[]>(() => {
    const groups = tab === "builtin" ? groupPlanVersions(found) : found.map((plan) => ({ plan, older: [] as WorkoutPlan[] }));
    return groups.flatMap(({ plan, older }): ListRow[] => {
      const open = openOlder.has(plan.id);
      const rows: ListRow[] = [{ kind: "plan", plan }];
      if (open) rows.push(...older.map((p): ListRow => ({ kind: "plan", plan: p })));
      if (older.length > 0) rows.push({ kind: "toggle", headId: plan.id, count: older.length, open });
      return rows;
    });
  }, [found, tab, openOlder]);

  const create = () => {
    clearDraft();
    router.push("/plan-form");
  };
  const edit = useCallback(
    (p: WorkoutPlan) => {
      clearDraft();
      router.push({ pathname: "/plan-form", params: { id: p.id } });
    },
    [router],
  );
  // One tap from a plan card. Same rule as the "Nowy trening" button: while a workout is in progress
  // the bar offers "Kontynuuj trening" instead, so this opens that workout rather than starting a second.
  const activeId = active?.id ?? null;
  const start = useCallback(
    (p: WorkoutPlan) => {
      if (activeId) {
        router.navigate({ pathname: "/workout/[id]", params: { id: activeId } });
        return;
      }
      try {
        const w = act((ctx) =>
          createWorkout(ctx, {
            workoutDate: new Date().toISOString(),
            workoutName: planLabel(p),
            workoutPlanId: p.id,
          }),
        );
        router.push({ pathname: "/workout/[id]", params: { id: w.id } });
      } catch {
        showToast("Błąd tworzenia treningu");
      }
    },
    [act, activeId, router],
  );
  const duplicate = useCallback(
    (p: WorkoutPlan) => {
      try {
        act((ctx) => duplicatePlan(ctx, p.id));
      } catch {
        showToast("Nie udało się zduplikować planu");
      }
    },
    [act],
  );
  const favorite = useCallback(
    (p: WorkoutPlan) => {
      try {
        act((ctx) => setPlanFavorite(ctx, p.id, !p.isFavorite));
      } catch {
        showToast("Nie udało się zmienić ulubionego");
      }
    },
    [act],
  );

  const header = (
    <View style={styles.top}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
          Plany
        </Text>
      </View>
      <View style={[styles.hint, { backgroundColor: c.surface2, borderColor: c.border }]}>
        <Text style={{ color: c.a1, fontSize: 16 }}>★</Text>
        <Text style={[styles.hintText, { color: c.textSub }]}>
          Zaznacz gwiazdkę przy planie, aby móc wybrać go podczas tworzenia treningu
        </Text>
      </View>
      <Button
        testID="plan-create"
        size="lg"
        fullWidth
        icon={<Icon name="plusLines" size={18} strokeWidth={2.5} color={c.onAccent} />}
        onPress={create}
        style={styles.cta}
      >
        Stwórz nowy plan
      </Button>
      <View style={[styles.tabs, { backgroundColor: c.surface2, borderColor: c.border }]}>
        {TABS.map((t) => (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={t.id}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === t.id }}
            testID={`plans-tab-${t.id}`}
            onPress={() => setTab(t.id)}
            style={[styles.tab, tab === t.id && { backgroundColor: c.surface }]}
          >
            <Text style={[styles.tabText, { color: tab === t.id ? c.text : c.textMuted }]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.searchRow}>
        <View style={[styles.search, { backgroundColor: c.surface2, borderColor: c.border }]}>
          <Icon name="search" size={14} strokeWidth={2.5} color={c.textMuted} />
          <TextInput
            testID="plans-search"
            value={search}
            onChangeText={setSearch}
            placeholder="Szukaj planów…"
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            autoCorrect={false}
            style={[styles.searchInput, { color: c.text }]}
          />
          {search ? (
            <Pressable hitSlop={HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Wyczyść"
              testID="plans-search-clear"
              onPress={() => setSearch("")}
            >
              <Text style={{ color: c.textMuted, fontSize: 16 }}>×</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ expanded: showSort }}
          testID="plans-sort"
          onPress={() => setShowSort((v) => !v)}
          style={[
            styles.sortButton,
            { backgroundColor: showSort ? c.a1 : c.surface2, borderColor: c.border },
          ]}
        >
          <Icon name="sortLines" color={showSort ? c.onAccent : c.textSub} />
          <Text style={[styles.sortText, { color: showSort ? c.onAccent : c.textSub }]}>Sortuj</Text>
        </Pressable>
      </View>
      {showSort ? (
        <View style={styles.sorts}>
          {SORTS.map(([id, label]) => (
            <Pressable hitSlop={HIT_SLOP_Y}
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: sort === id }}
              testID={`plans-sort-${id}`}
              onPress={() => setSort(id)}
              style={[
                styles.sortChip,
                { backgroundColor: sort === id ? c.a1 : c.surface2, borderColor: c.border },
              ]}
            >
              <Text style={[styles.sortText, { color: sort === id ? c.onAccent : c.textSub }]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.flex}>
    <FlashList
      data={list}
      keyExtractor={(row) => (row.kind === "plan" ? row.plan.id : `older-${row.headId}`)}
      getItemType={(row) => row.kind}
      extraData={userId}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + 20,
        paddingHorizontal: 20,
        paddingBottom: clearance,
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={<EmptyTab tab={tab} />}
      renderItem={({ item: row }) =>
        row.kind === "toggle" ? (
          <Button
            variant="secondary"
            size="sm"
            testID={`plan-older-${row.headId}`}
            onPress={() => toggleOlder(row.headId)}
            style={styles.olderToggle}
          >
            {row.open ? "Ukryj starsze wersje" : `Pokaż starsze wersje (${row.count})`}
          </Button>
        ) : (
          <PlanCard
            plan={row.plan}
            isOwner={row.plan.creatorUserId === userId}
            canEdit={canEditPlan(row.plan, userId, isAdmin)}
            onEdit={edit}
            onStart={start}
            onDelete={remove}
            onDuplicate={duplicate}
            onFavorite={favorite}
          />
        )
      }
    />
    {pending ? <UndoToast message="Usunięto plan" onUndo={undo} bottom={clearance + 8} /> : null}
    </View>
  );
}

function EmptyTab({ tab }: { tab: PlanListTab }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [title, hint] = {
    favorites: ["Brak ulubionych", "Kliknij ★ przy planie, aby dodać do ulubionych"],
    mine: ["Brak planów", "Stwórz swój pierwszy plan treningowy"],
    builtin: ["Brak wbudowanych planów", null],
    community: ["Brak publicznych planów społeczności", null],
  }[tab];
  return (
    <View testID={`plans-empty-${tab}`} style={styles.empty}>
      <Text style={[styles.emptyTitle, { color: c.textMuted }]}>{title}</Text>
      {hint ? <Text style={[styles.emptyHint, { color: c.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

type ListRow = { kind: "plan"; plan: WorkoutPlan } | { kind: "toggle"; headId: string; count: number; open: boolean };

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  olderToggle: { marginBottom: 12 },
  top: { marginBottom: 0 },
  titleBlock: { marginBottom: 20 },
title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
  hint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  hintText: { flex: 1, fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  cta: { marginBottom: 16 },
  tabs: { flexDirection: "row", padding: 4, borderRadius: 12, borderWidth: 1, marginBottom: 16 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 12 },
  tabText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  search: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: { flex: 1, padding: 0, fontFamily: fonts.dmSans[400], fontSize: 13 },
  sortButton: {
    flexDirection: "row",
    gap: 4,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sortText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  sorts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  sortChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1 },
  empty: { alignItems: "center", paddingVertical: 48 },
  emptyTitle: {
    fontFamily: fonts.dmSans[500],
    fontSize: 15,
    lineHeight: 22.5,
    textAlign: "center",
    marginBottom: 4,
  },
  emptyHint: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center" },
  card: {
    borderRadius: 16,
    borderWidth: 1.5,
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 14,
    marginBottom: 12,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 8 },
  name: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 21 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginBottom: 4 },
  tag: {
    fontFamily: fonts.dmSans[500],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
  },
  items: { borderTopWidth: 1, marginTop: 8, marginBottom: 12, paddingTop: 10 },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  itemNo: { width: 20, textAlign: "right", fontFamily: fonts.dmSans[700], fontSize: 12 },
  itemBody: { flex: 1 },
  itemName: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  itemAlts: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  start: { marginTop: 8 },
  actions: { flexDirection: "row", gap: 8, marginTop: 8 },
  wide: { flex: 1, minWidth: 0 },
});
