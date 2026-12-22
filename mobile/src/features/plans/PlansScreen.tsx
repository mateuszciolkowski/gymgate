import { FlashList } from "@shopify/flash-list";
import { useIsFocused, useRouter } from "expo-router";
import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  deletePlan,
  duplicatePlan,
  duplicateProgram,
  getProfile,
  listAllPlans,
  listWorkouts,
  setActivePlan,
  setPlanFavorite,
  startPlanVersion,
} from "@/db/repositories";
import type { Db } from "@/db/types";
import {
  AUDIENCE_FILTERS,
  AUDIENCE_LABEL,
  byAudience,
  canEditPlan,
  copyName,
  copyNameError,
  defaultPlanTab,
  exerciseCountLabel,
  planMuscles,
  planTabs,
  visiblePlans,
  type AudienceFilter,
  type PlanListTab,
  type PlanSort,
} from "@/domain/planList";
import { bodyPartLabel } from "@/domain/muscles";
import { planVersionLabel } from "@/domain/planVersion";
import { supersetLabels } from "@/domain/superset";
import type { Workout, WorkoutPlan } from "@/domain/types";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { Button, FilterChip, FormField, guardWrite, Icon, IconButton, Modal, showToast, TextField, useBarClearance } from "@/ui";
import { startFromPlan } from "@/features/workouts/startFromPlan";
import { useActiveWorkout } from "@/features/workouts/queries";
import { SupersetChip } from "@/features/workouts/SupersetChip";
import { UndoToast } from "@/features/workouts/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/useUndoableSetDelete";
import { clearDraft } from "./draftStore";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { HIT_SLOP, HIT_SLOP_Y } from "@/ui/touch";
import { dayTitle, groupPlanDays, newProgramError, planKey, recommendedDayId, programCopyError, programCopyName, programVersion, type PlanGroup } from "@/domain/planDays";
import { randomUUID } from "expo-crypto";

type Row = { group: PlanGroup<WorkoutPlan> } | { label: string };

const SORTS: [PlanSort, string][] = [
  ["az", "A–Z"],
  ["za", "Z–A"],
  ["newest", "Najnowsze"],
  ["oldest", "Najstarsze"],
];

interface CardProps {
  plan: WorkoutPlan;
  /** A day inside a plan with days (ADR 065): shows the day's name; a built-in day has no main action (the plan copies). */
  inGroup?: boolean;
  canEdit: boolean;
  onEdit: (p: WorkoutPlan) => void;
  onStart: (p: WorkoutPlan) => void;
  /** Built-in plans are templates (ADR 058): the main action makes the user's own copy. */
  onCopy: (p: WorkoutPlan) => void;
  onDelete: (p: WorkoutPlan) => void;
  onNewVersion: (p: WorkoutPlan) => void;
  onFavorite: (p: WorkoutPlan) => void;
  /** "Moje" only (ADR 067): whether this one-day plan is the active one; undefined = no button. */
  isActive?: boolean;
  onActivate?: (key: string | null) => void;
}

/** The active plan's main action (ADR 076): today's day, as on Start. */
function StartTodayButton({ days, workouts, onStart }: { days: WorkoutPlan[]; workouts: Workout[]; onStart: (p: WorkoutPlan) => void }) {
  const todayId = recommendedDayId(days, workouts);
  const today = days.find((d) => d.id === todayId);
  if (!today) return null;
  return (
    <Button fullWidth testID="plan-start-today" onPress={() => onStart(today)}>
      {`Rozpocznij ${dayTitle(today)}`}
    </Button>
  );
}

/** "Ustaw jako aktywny" / "✓ Aktywny" (ADR 067): tapping the active one clears it. A state, not the main action, so never filled (ADR 073). */
function ActiveToggle({ planKey: key, isActive, onActivate, wide }: { planKey: string; isActive: boolean; onActivate: (key: string | null) => void; wide?: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      hitSlop={HIT_SLOP_Y}
      accessibilityRole="button"
      accessibilityState={{ selected: isActive }}
      testID={`plan-active-${key}`}
      onPress={() => onActivate(isActive ? null : key)}
      style={[
        styles.sortChip,
        wide ? [styles.wideControl, { borderRadius: theme.radii.md }] : styles.activeChip,
        { backgroundColor: c.surface2, borderColor: isActive ? c.a1 : c.borderMed },
      ]}
    >
      <Text numberOfLines={1} style={[styles.sortText, wide && styles.wideText, { color: isActive ? c.a1 : c.textSub }]}>
        {isActive ? "✓ Aktywny" : "Ustaw jako aktywny"}
      </Text>
    </Pressable>
  );
}

/** The star of a plan: a one-day plan, or a whole plan with days (ADR 067). */
function FavoriteStar({ on, testID, onPress }: { on: boolean; testID: string; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <IconButton label={on ? "Usuń z ulubionych" : "Dodaj do ulubionych"} variant="ghost" size={44} testID={testID} onPress={onPress} style={styles.star}>
      <Text style={{ color: on ? c.a1 : c.textMuted, fontSize: 22 }}>{on ? "★" : "☆"}</Text>
    </IconButton>
  );
}

const PlanCard = memo(function PlanCard({
  plan,
  inGroup,
  canEdit,
  onEdit,
  onStart,
  onCopy,
  onDelete,
  onNewVersion,
  onFavorite,
  isActive,
  onActivate,
}: CardProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [expanded, setExpanded] = useState(false);
  const labels = supersetLabels(plan.items);
  const [menuOpen, setMenuOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  // A day of a plan with days has no version of its own (ADR 069): the plan card shows it.
  const versionLabel = inGroup ? null : planVersionLabel(plan.currentVersion);
  const muscles = planMuscles(plan);
  const isTemplate = plan.creatorUserId === null;
  return (
    <View
      testID={`plan-${plan.id}`}
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.borderMed, borderRadius: theme.radii.lg, boxShadow: toBoxShadow(theme.cardShadow) },
      ]}
    >
      <View style={styles.cardTop}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          testID={`plan-toggle-${plan.id}`}
          onPress={() => setExpanded((v) => !v)}
          style={styles.flex}
        >
          <Text numberOfLines={2} style={[styles.name, display(700, true), { color: c.text }]}>
            {inGroup ? dayTitle(plan) : plan.name}
          </Text>
          <Text style={[styles.meta, { color: c.textMuted }]}>
            {exerciseCountLabel(plan.items.length)}
            {versionLabel ? <Text testID={`plan-version-label-${plan.id}`}>{"  "}• {versionLabel}</Text> : null}
            {isTemplate && !inGroup ? <Text testID={`plan-audience-${plan.id}`}>{"  "}• {AUDIENCE_LABEL[plan.audience ?? "UNISEX"]}</Text> : null}
            {plan.shortName && plan.shortName !== plan.name ? `  • Skrót: ${plan.shortName}` : null}
          </Text>
        </Pressable>
        {/* A day's favourite is its plan's (ADR 067): the star is on the plan card. */}
        {inGroup ? null : <FavoriteStar on={plan.isFavorite} testID={`plan-favorite-${plan.id}`} onPress={() => onFavorite(plan)} />}
      </View>
      {isActive !== undefined && onActivate ? <ActiveToggle planKey={planKey(plan)} isActive={isActive} onActivate={onActivate} /> : null}
      {muscles.length > 0 ? (
        <View style={styles.tags}>
          {muscles.map((m) => (
            <Text
              key={m}
              style={[styles.tag, { color: c.textSub, backgroundColor: c.surface2, borderColor: c.border }]}
            >
              {bodyPartLabel(m)}
            </Text>
          ))}
        </View>
      ) : null}

      {expanded && plan.items.length > 0 ? (
        <View testID={`plan-items-${plan.id}`} style={[styles.items, { borderTopColor: c.border }]}>
          {plan.items.map((item, i) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={[styles.itemNo, { color: c.textMuted }]}>{i + 1}.</Text>
              <View style={styles.itemBody}>
                <View style={styles.itemNameLine}>
                  <Text style={[styles.itemName, styles.itemNameText, { color: c.textSub }]}>{item.exercise.name}</Text>
                  {labels[i] ? <SupersetChip label={labels[i]} testID={`plan-item-superset-${item.id}`} /> : null}
                </View>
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

      <View style={styles.actions}>
        {isTemplate && inGroup ? (
          <View style={styles.wide} />
        ) : isTemplate ? (
          <Button testID={`plan-copy-${plan.id}`} onPress={() => onCopy(plan)} style={styles.wide}>
            Zacznij z tym planem
          </Button>
        ) : (
          // A day inside a plan is one of several: only a one-day plan has a primary button here (ADR 073).
          <Button variant={inGroup ? "secondary" : "primary"} testID={`plan-start-${plan.id}`} onPress={() => onStart(plan)} style={styles.wide}>
            Rozpocznij trening
          </Button>
        )}
        {canEdit ? (
          <IconButton label="Więcej" size={44} testID={`plan-more-${plan.id}`} onPress={() => setMenuOpen(true)}>
            <Icon name="more" size={18} color={c.textSub} />
          </IconButton>
        ) : null}
      </View>

      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={plan.name} maxWidth="sm">
        <View style={styles.menu}>
          {canEdit ? (
            <Button
              variant="secondary"
              fullWidth
              testID={`plan-edit-${plan.id}`}
              onPress={() => {
                setMenuOpen(false);
                onEdit(plan);
              }}
            >
              Edytuj
            </Button>
          ) : null}
          {canEdit ? (
            <Button
              variant="secondary"
              fullWidth
              testID={`plan-new-version-${plan.id}`}
              onPress={() => {
                setMenuOpen(false);
                setVersionOpen(true);
              }}
            >
              Utwórz nową wersję
            </Button>
          ) : null}
          {canEdit ? (
            <Button
              variant="danger"
              fullWidth
              testID={`plan-delete-${plan.id}`}
              onPress={() => {
                setMenuOpen(false);
                onDelete(plan);
              }}
            >
              Usuń plan
            </Button>
          ) : null}
        </View>
      </Modal>
      <NewVersionConfirm
        isOpen={versionOpen}
        onClose={() => setVersionOpen(false)}
        onConfirm={() => {
          setVersionOpen(false);
          onNewVersion(plan);
        }}
      />
    </View>
  );
});

/** Plans tab (PWA PlansScreen): two tabs (Moje, Gotowe), fuzzy search, sort, cards with start, favorite star and a "⋯" menu (edit / duplicate / delete). */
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
  const activePlanKey = useDbQuery(useCallback((db: Db) => getProfile(db)?.activePlanKey ?? null, []));
  const doneWorkouts = useDbQuery(useCallback((db: Db) => (activePlanKey ? listWorkouts(db, { status: "COMPLETED" }) : []), [activePlanKey]));
  const active = useActiveWorkout();
  const [pickedTab, setPickedTab] = useState<PlanListTab | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PlanSort>("az");
  const [showSort, setShowSort] = useState(false);
  const [audience, setAudience] = useState<AudienceFilter>("all");
  /** The built-in plan being copied: one plan, or every day of a plan with days (ADR 065). */
  const [copyFrom, setCopyFrom] = useState<PlanGroup<WorkoutPlan> | null>(null);
  const copyOne = useCallback((p: WorkoutPlan) => setCopyFrom({ key: p.id, programId: null, name: p.name, days: [p] }), []);

  const tabbed = useMemo(() => planTabs(plans, userId), [plans, userId]);
  // No tab picked yet: open on the first non-empty one (#123). Nothing is remembered.
  const tab = pickedTab ?? defaultPlanTab({ mine: tabbed.mine.length, builtin: tabbed.builtin.length });
  const tabs: { id: PlanListTab; label: string }[] = [
    { id: "mine", label: `Moje · ${groupPlanDays(tabbed.mine).length}` },
    { id: "builtin", label: `Gotowe · ${groupPlanDays(tabbed.builtin).length}` },
  ];
  const rows = useMemo<Row[]>(() => {
    const list = visiblePlans(tab === "builtin" ? byAudience(tabbed.builtin, audience) : tabbed.mine, search, sort);
    // A plan with days is one unit: a favourite when any of its days is (ADR 067).
    const groups = groupPlanDays(list).map((group) => ({ group }));
    const favorites = groups.filter((r) => r.group.days.some((d) => d.isFavorite));
    const others = groups.filter((r) => !r.group.days.some((d) => d.isFavorite));
    // Section labels only when there is something to tell apart.
    if (favorites.length === 0 || others.length === 0) return groups;
    return [{ label: "Ulubione" }, ...favorites, { label: "Pozostałe" }, ...others];
  }, [tabbed, tab, search, sort, audience]);

  // "+ Nowy plan" (ADR 070): a plan is named first and gets its days on "Edytuj plan"; nothing is saved before its first day.
  const [creating, setCreating] = useState(false);
  const createProgram = (name: string) => {
    setCreating(false);
    router.push({ pathname: "/program-edit", params: { programId: randomUUID(), programName: name } });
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
        const w = act((ctx) => startFromPlan(ctx, p));
        router.push({ pathname: "/workout/[id]", params: { id: w.id } });
      } catch {
        showToast("Błąd tworzenia treningu");
      }
    },
    [act, activeId, router],
  );
  // "Zacznij z tym planem" (#402, ADR 058, ADR 065): the copy lands in "Moje"; works offline like every local write.
  const createCopy = (name: string) => {
    const from = copyFrom!;
    if (from.programId) act((ctx) => duplicateProgram(ctx, from.days.map((d) => d.id), name));
    else act((ctx) => duplicatePlan(ctx, from.days[0]!.id, name));
    setCopyFrom(null);
    setSearch("");
    setPickedTab("mine");
    showToast(`Utworzono plan „${name}”`);
  };
  const newVersion = useCallback(
    (p: WorkoutPlan) => {
      try {
        act((ctx) => startPlanVersion(ctx, p.id));
      } catch {
        showToast("Nie udało się utworzyć nowej wersji");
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
  // The whole plan with days: favourites every day, or unfavourites every favourite one (ADR 067).
  const favoriteGroup = (g: PlanGroup<WorkoutPlan>) => {
    const on = g.days.some((d) => d.isFavorite);
    try {
      act((ctx) => {
        for (const d of g.days) if (d.isFavorite === on) setPlanFavorite(ctx, d.id, !on);
      });
    } catch {
      showToast("Nie udało się zmienić ulubionego");
    }
  };
  const activate = useCallback((key: string | null) => guardWrite(() => act((ctx) => setActivePlan(ctx, key))), [act]);

  const header = (
    <View style={styles.top}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
          Plany
        </Text>
        <Button testID="plan-create" onPress={() => setCreating(true)}>
          + Nowy plan
        </Button>
      </View>
      <View style={[styles.tabs, { backgroundColor: c.surface2, borderColor: c.border }]}>
        {tabs.map((t) => (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={t.id}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === t.id }}
            testID={`plans-tab-${t.id}`}
            onPress={() => setPickedTab(t.id)}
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
      {tab === "builtin" ? (
        <View style={styles.sorts} accessibilityLabel="Dla kogo">
          {AUDIENCE_FILTERS.map(([value, label]) => (
            <FilterChip key={value} label={label} isActive={audience === value} onPress={() => setAudience(value)} testID={`plans-audience-${value}`} />
          ))}
        </View>
      ) : null}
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
      data={rows}
      keyExtractor={(r) => ("group" in r ? r.group.key : r.label)}
      getItemType={(r) => ("group" in r ? (r.group.programId ? "program" : "plan") : "label")}
      extraData={[userId, activePlanKey, doneWorkouts]}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + 20,
        paddingHorizontal: 20,
        paddingBottom: clearance,
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={<EmptyTab tab={tab} />}
      renderItem={({ item: r }) =>
        "group" in r ? (
          r.group.programId ? (
            <View
              testID={`program-${r.group.programId}`}
              style={[styles.program, { backgroundColor: c.surface, borderColor: c.borderMed, borderRadius: theme.radii.lg }]}
            >
              <View style={styles.programTop}>
                <View style={styles.flex}>
                  <Text style={[styles.programName, display(700, true), { color: c.text }]}>{r.group.name}</Text>
                  <Text style={[styles.meta, { color: c.textMuted }]}>
                    {r.group.days.length} {r.group.days.length === 1 ? "dzień" : "dni"}
                    {programVersion(r.group.days) > 1 ? <Text testID={`program-version-label-${r.group.programId}`}>{"  "}• Wersja {programVersion(r.group.days)}</Text> : null}
                    {tab === "builtin" ? `  • ${AUDIENCE_LABEL[r.group.days[0]?.audience ?? "UNISEX"]}` : ""}
                  </Text>
                </View>
                {tab === "builtin" ? (
                  <Button testID={`program-copy-${r.group.programId}`} onPress={() => setCopyFrom(r.group)}>
                    Zacznij z tym planem
                  </Button>
                ) : null}
                <FavoriteStar
                  on={r.group.days.some((d) => d.isFavorite)}
                  testID={`program-favorite-${r.group.programId}`}
                  onPress={() => favoriteGroup(r.group)}
                />
              </View>
              {tab === "mine" ? (
                <>
                  {activePlanKey === r.group.key ? <StartTodayButton days={r.group.days} workouts={doneWorkouts} onStart={start} /> : null}
                  {/* "Aktywny" and "Edytuj plan" share one row, equal width and height (owner, 21.12.2026). */}
                  <View style={styles.programTools}>
                    <ActiveToggle wide planKey={r.group.key} isActive={activePlanKey === r.group.key} onActivate={activate} />
                    <Button
                      variant="secondary"
                      testID={`program-edit-${r.group.programId}`}
                      onPress={() => router.push({ pathname: "/program-edit", params: { programId: r.group.programId! } })}
                      style={styles.wideControl}
                    >
                      ✎ Edytuj plan
                    </Button>
                  </View>
                  {/* Editing, ordering and deleting the days is on "Edytuj plan" (ADR 068); the card only starts them. */}
                  {r.group.days.map((d) => (
                    <View key={d.id} testID={`plan-${d.id}`} style={[styles.dayRow, { backgroundColor: c.surface2, borderColor: c.border }]}>
                      <View style={styles.flex}>
                        <Text numberOfLines={1} style={[styles.name, display(700, true), { color: c.text }]}>
                          {dayTitle(d)}
                        </Text>
                        <Text style={[styles.meta, { color: c.textMuted }]}>{exerciseCountLabel(d.items.length)}</Text>
                      </View>
                      {d.dayOptional ? (
                        <Text testID={`plan-extra-${d.id}`} style={[styles.extraChip, { color: c.textMuted, borderColor: c.borderMed }]}>
                          Dodatkowy
                        </Text>
                      ) : null}
                      <Button variant="secondary" testID={`plan-start-${d.id}`} accessibilityLabel={`Rozpocznij trening: ${dayTitle(d)}`} onPress={() => start(d)}>
                        Rozpocznij
                      </Button>
                    </View>
                  ))}
                </>
              ) : r.group.days.map((d) => (
                <PlanCard
                  key={d.id}
                  plan={d}
                  inGroup
                  canEdit={canEditPlan(d, userId, isAdmin)}
                  onEdit={edit}
                  onStart={start}
                  onCopy={copyOne}
                  onDelete={remove}
                  onNewVersion={newVersion}
                  onFavorite={favorite}
                />
              ))}
            </View>
          ) : (
            <PlanCard
              plan={r.group.days[0]!}
              canEdit={canEditPlan(r.group.days[0]!, userId, isAdmin)}
              onEdit={edit}
              onStart={start}
              onCopy={copyOne}
              onDelete={remove}
              onNewVersion={newVersion}
              onFavorite={favorite}
              isActive={tab === "mine" ? activePlanKey === r.group.key : undefined}
              onActivate={activate}
            />
          )
        ) : (
          <Text style={[styles.sectionLabel, { color: c.textMuted }]}>{r.label}</Text>
        )
      }
    />
    {creating ? <NewPlanModal own={tabbed.mine} onCreate={createProgram} onClose={() => setCreating(false)} /> : null}
    {pending ? <UndoToast message="Usunięto plan" onUndo={undo} bottom={clearance + 8} /> : null}
    {copyFrom ? (
      <CopyPlanModal
        key={copyFrom.key}
        templateName={copyFrom.name}
        dayNames={copyFrom.programId ? copyFrom.days.map(dayTitle) : null}
        ownNames={tabbed.mine.map((p) => p.name)}
        onCreate={createCopy}
        onClose={() => setCopyFrom(null)}
      />
    ) : null}
    </View>
  );
}

/** "Zacznij z tym planem" (#402, ADR 058, ADR 065): the user names their copy of a built-in plan, prefilled with the plan's name. */
function CopyPlanModal({
  templateName,
  dayNames,
  ownNames,
  onCreate,
  onClose,
}: {
  templateName: string;
  /** Plan with days: its day names; every "<name> - <day>" must be free. Null = a one-day plan. */
  dayNames: string[] | null;
  ownNames: string[];
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [name, setName] = useState(() => (dayNames ? programCopyName(templateName, dayNames, ownNames) : copyName(templateName, ownNames)));
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const invalid = dayNames ? programCopyError(name, dayNames, ownNames) : copyNameError(name, ownNames);
    if (invalid) return setError(invalid);
    try {
      onCreate(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się utworzyć planu");
    }
  };
  return (
    <Modal isOpen onClose={onClose} title="Zacznij z tym planem" maxWidth="sm">
      <View style={styles.menu}>
        <Text style={[styles.emptyHint, { color: c.textSub, textAlign: "left" }]}>
          Plan trafi do „Moje”. Trenujesz na nim i możesz go zmieniać pod siebie.
        </Text>
        <FormField label="Nazwa planu" error={error}>
          <TextField
            testID="plan-copy-name"
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            maxLength={dayNames ? 60 : 100}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        </FormField>
        <Button testID="plan-copy-submit" fullWidth onPress={submit}>
          Utwórz plan
        </Button>
      </View>
    </Modal>
  );
}

/** "+ Nowy plan" (ADR 070): the name of a new plan with days; its days are added on "Edytuj plan". */
function NewPlanModal({ own, onCreate, onClose }: { own: WorkoutPlan[]; onCreate: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const invalid = newProgramError(name, own);
    if (invalid) return setError(invalid);
    onCreate(name.trim());
  };
  return (
    <Modal isOpen onClose={onClose} title="Nowy plan" maxWidth="sm">
      <View style={styles.menu}>
        <FormField label="Nazwa planu" error={error} hint="Dni (np. Trening A, B) dodasz w następnym kroku">
          <TextField
            testID="new-plan-name"
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="np. FBW"
            maxLength={60}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        </FormField>
        <Button testID="new-plan-submit" fullWidth onPress={submit}>
          Utwórz
        </Button>
      </View>
    </Modal>
  );
}

function EmptyTab({ tab }: { tab: PlanListTab }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [title, hint] = {
    mine: ["Brak planów", "Stwórz swój pierwszy plan treningowy"],
    builtin: ["Brak wbudowanych planów", null],
  }[tab];
  return (
    <View testID={`plans-empty-${tab}`} style={styles.empty}>
      <Text style={[styles.emptyTitle, { color: c.textMuted }]}>{title}</Text>
      {hint ? <Text style={[styles.emptyHint, { color: c.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  top: { marginBottom: 0 },
title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 20 },
  sectionLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 },
  menu: { gap: 8 },
  star: { marginTop: -8, marginRight: -10 },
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
  itemNameLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  itemNameText: { flexShrink: 1 },
  itemName: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  itemAlts: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: "row", gap: 8, marginTop: 8, alignItems: "center" },
  wide: { flex: 1, minWidth: 0 },
  program: { borderWidth: 1.5, paddingTop: 16, paddingHorizontal: 12, paddingBottom: 4, marginBottom: 12 },
  programTop: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 12, paddingHorizontal: 4 },
  programName: { fontFamily: pwaBarlow[700], fontSize: 19, lineHeight: 23 },
  programTools: { flexDirection: "row", gap: 8, marginBottom: 12, paddingHorizontal: 4 },
  activeChip: { alignSelf: "flex-start", marginBottom: 4 },
  wideControl: { flex: 1, minWidth: 0, minHeight: 44, alignItems: "center", justifyContent: "center" },
  wideText: { fontSize: 14, lineHeight: 21 },
  extraChip: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1, overflow: "hidden" },
  dayRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, marginBottom: 8, borderRadius: 12, borderWidth: 1 },
});
