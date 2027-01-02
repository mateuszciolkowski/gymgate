import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { randomUUID } from "expo-crypto";
import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
import { activeGroup, dayTitle, groupPlanDays, newProgramError, planKey, programCopyError, programCopyName, type PlanGroup } from "@/domain/planDays";
import {
  canEditPlan,
  copyName,
  copyNameError,
  defaultPlanTab,
  planTabs,
  visiblePlans,
  type PlanListTab,
  type PlanSort,
} from "@/domain/planList";
import { openPlans, planToolsShown, shelfOrder } from "@/domain/planShelf";
import { ownPlanName, planFamilies, shownVariant, type PlanFamily, type PlanWho } from "@/domain/planFamilies";
import type { WorkoutPlan } from "@/domain/types";
import { useActiveWorkout } from "@/features/workouts/queries";
import { PlanMatchCard } from "@/features/workouts/PlanMatchCard";
import { RunningWorkoutDialog } from "@/features/workouts/RunningWorkoutDialog";
import { copyBuiltInPlan, openOrStartFromPlan, switchToPlan } from "@/features/workouts/startFromPlan";
import { UndoToast } from "@/features/workouts/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/useUndoableSetDelete";
import { useAction, useDb, useDbQuery } from "@/providers";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, FilterChip, FormField, guardWrite, Icon, Invite, Modal, SearchField, Segments, showToast, TextField, tourTarget, useBarClearance, useTourPress } from "@/ui";
import { canMatchPlan } from "@/domain/planMatch";
import { Row, SettingsSection } from "@/features/settings/SettingsRow";
import { clearDraft } from "./draftStore";
import { PlanCard } from "./PlanCard";

const SORTS: [PlanSort, string][] = [
  ["az", "A-Z"],
  ["za", "Z-A"],
  ["newest", "Najnowsze"],
  ["oldest", "Najstarsze"],
];

/** Plany (PWA PlansScreen, ADR 081): two tabs (Moje, Gotowe) of plans as cards; the active one on top and open, the others as rows. */
export function PlansScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const act = useAction();
  const { userId } = useDb();
  const focused = useIsFocused();
  const allPlans = useDbQuery(useCallback((db: Db) => listAllPlans(db), []), focused);
  // The plan disappears at once and is deleted when "Cofnij" goes away (ADR 023), like a set in a workout.
  const { pending, request, undo } = useUndoableSetDelete((p) => guardWrite(() => act((ctx) => deletePlan(ctx, p.id))));
  const plans = useMemo(() => (pending ? allPlans.filter((p) => p.id !== pending.id) : allPlans), [allPlans, pending]);
  const remove = useCallback((p: WorkoutPlan) => request({ id: p.id }), [request]);
  const isAdmin = useDbQuery(useCallback((db: Db) => getProfile(db)?.isAdmin ?? false, []));
  const activePlanKey = useDbQuery(useCallback((db: Db) => getProfile(db)?.activePlanKey ?? null, []));
  const doneWorkouts = useDbQuery(useCallback((db: Db) => listWorkouts(db, { status: "COMPLETED" }), []), focused); // the whole history: not on every set saved under this tab
  const active = useActiveWorkout();
  const [pickedTab, setPickedTab] = useState<PlanListTab | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<PlanSort>("az");
  const [showSort, setShowSort] = useState(false);
  /** For whom the ready plans are shown, one choice for all of them (ADR 117). */
  const [who, setWho] = useState<PlanWho | null>(null);
  /** The built-in plan being copied: one plan, or every day of a plan with days (ADR 065). */
  /** The variant shown on a ready plan with several (ADR 113), by the plan's family key. */
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [copyFrom, setCopyFrom] = useState<PlanGroup<WorkoutPlan> | null>(null);
  /** The plan opened beside the active one (ADR 081): undefined = nothing chosen yet, null = closed. */
  const [pickedPlan, setPickedPlan] = useState<string | null | undefined>(undefined);
  const listRef = useRef<FlashListRef<PlanFamily<WorkoutPlan>>>(null);

  const tabbed = useMemo(() => planTabs(plans, userId), [plans, userId]);
  // No tab picked yet: open on the first non-empty one (#123). Nothing is remembered.
  const tab = pickedTab ?? defaultPlanTab({ mine: tabbed.mine.length, builtin: tabbed.builtin.length });
  const tabs: { id: PlanListTab; label: string; props?: ReturnType<typeof tourTarget> }[] = [
    { id: "mine", label: `Moje · ${groupPlanDays(tabbed.mine).length}` },
    { id: "builtin", label: `Gotowe · ${planFamilies(groupPlanDays(tabbed.builtin)).length}`, props: tourTarget("ready") },
  ];
  const pickTab = (id: PlanListTab) => {
    setPickedTab(id);
    setPickedPlan(undefined);
  };
  useTourPress("ready", () => pickTab("builtin"));
  const mine = tab === "mine";
  // Hidden tools must not filter: a search typed on a long list does not hide plans on a short one.
  const toolsShown = planToolsShown((mine ? groupPlanDays(tabbed.mine) : planFamilies(groupPlanDays(tabbed.builtin))).length);
  const searchText = toolsShown ? search : "";
  const shelf = useMemo((): PlanFamily<WorkoutPlan>[] => {
    const list = tabbed[tab];
    // A plan matches when any of its days does, and always shows whole.
    const hits = new Set(visiblePlans(list, searchText, sort).map((p) => p.id));
    const groups = groupPlanDays(visiblePlans(list, "", sort)).filter((g) => g.days.some((d) => hits.has(d.id)));
    return tab === "mine" ? shelfOrder(groups, activePlanKey).map((g) => ({ key: g.key, name: g.name, who: [], variants: [g] })) : planFamilies(groups);
  }, [tabbed, tab, searchText, sort, activePlanKey]);
  const open = openPlans(shelf.map((g) => g.key), mine ? activePlanKey : null, pickedPlan);
  const filtered = searchText !== "";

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
  // One tap from a plan card. Another workout in progress is asked about (ADR 185); the same day is simply opened.
  const activeId = active?.id ?? null;
  const activePlanId = active?.workoutPlanId ?? null;
  const [startInstead, setStartInstead] = useState<WorkoutPlan | null>(null);
  const goBack = useCallback(() => {
    setStartInstead(null);
    if (activeId) router.navigate({ pathname: "/workout/[id]", params: { id: activeId } });
  }, [activeId, router]);
  const start = useCallback(
    (p: WorkoutPlan, switched = false) => {
      if (activeId && !switched) return activePlanId === p.id ? goBack() : setStartInstead(p);
      setStartInstead(null);
      try {
        const w = act((ctx) => (switched ? switchToPlan(ctx, p) : openOrStartFromPlan(ctx, p)));
        router.navigate({ pathname: "/workout/[id]", params: { id: w.id } });
      } catch {
        showToast("Nie udało się utworzyć treningu");
      }
    },
    [act, activeId, activePlanId, goBack, router],
  );
  // "Dodaj do moich planów" (#402, ADR 058, ADR 065): the copy lands in "Moje"; works offline like every local write.
  const createCopy = (name: string) => {
    const from = copyFrom!;
    const copy = from.programId
      ? act((ctx) => duplicateProgram(ctx, from.days.map((d) => d.id), name))[0]!
      : act((ctx) => duplicatePlan(ctx, from.days[0]!.id, name));
    // Like the starter plan (ADR 076): the first plan shows on Start at once; a plan already active stays.
    if (!activeGroup(tabbed.mine, activePlanKey)) act((ctx) => setActivePlan(ctx, planKey(copy)));
    setPickedPlan(planKey(copy));
    setCopyFrom(null);
    setSearch("");
    setPickedTab("mine");
    showToast(`Utworzono plan „${name}”`);
  };
  /** "Dobierz plan do mnie" (ADR 115): the survey of Start for someone who has plans already. */
  const [matching, setMatching] = useState(false);
  const chooseMatched = (day: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    try {
      const copy = act((ctx) => copyBuiltInPlan(ctx, day, fitted));
      setMatching(false);
      setPickedPlan(planKey(copy));
      setSearch("");
      setPickedTab("mine");
      showToast(`Plan „${copy.programName ?? copy.name}” jest w Twoich planach`);
    } catch {
      showToast("Nie udało się zapisać planu. Spróbuj ponownie.");
    }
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
  const activate = (key: string, on: boolean) => {
    guardWrite(() => act((ctx) => setActivePlan(ctx, on ? key : null)));
    // The new active plan moves to the top; one that stops being active stays open where it lands.
    setPickedPlan(on ? undefined : key);
    if (on) listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const header = (
    <View>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
          Plany
        </Text>
        <View {...tourTarget("create")}>
          <Button variant="secondary" testID="plan-create" onPress={() => setCreating(true)}>
            + Nowy plan
          </Button>
        </View>
      </View>
      <View style={styles.block}>
        <Segments
          quiet
          testID="plans-tab"
          options={tabs}
          value={tab}
          onChange={pickTab}
        />
      </View>
      {toolsShown ? (
        <View style={[styles.searchRow, styles.block]}>
          <View style={styles.flex}>
            <SearchField value={search} onChange={setSearch} placeholder="Szukaj planów…" testID="plans-search" />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showSort }}
            testID="plans-sort"
            onPress={() => setShowSort((v) => !v)}
            style={[styles.sortButton, { backgroundColor: c.surface2, borderColor: c.border }]}
          >
            <Icon name="sortLines" color={c.text} />
            <Text style={[styles.sortText, { color: c.text }]}>Sortuj</Text>
          </Pressable>
        </View>
      ) : null}
      {toolsShown && showSort ? (
        <View style={[styles.chips, styles.block]} accessibilityLabel="Sortowanie">
          {SORTS.map(([id, label]) => (
            <FilterChip key={id} quiet label={label} isActive={sort === id} onPress={() => setSort(id)} testID={`plans-sort-${id}`} />
          ))}
        </View>
      ) : null}
      {!mine && tabbed.builtin.length > 0 ? (
        <View style={styles.block}>
          <View {...tourTarget("match")}>
            <Button variant="secondary" fullWidth testID="plans-match" onPress={() => setMatching(true)}>
              Dobierz plan do mnie
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.flex}>
    <Modal isOpen={matching} onClose={() => setMatching(false)} title="Dobierz plan" scroll>
      <PlanMatchCard plans={tabbed.builtin} onChoose={chooseMatched} onOpenPlans={() => setMatching(false)} onClose={() => setMatching(false)} />
    </Modal>
    <FlashList
      ref={listRef}
      data={shelf}
      keyExtractor={(g) => g.key}
      extraData={[userId, isAdmin, activePlanKey, doneWorkouts, pickedPlan, who, variants, start]}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + 20,
        paddingHorizontal: 20,
        paddingBottom: clearance,
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        mine && !filtered ? (
          <View testID="plans-empty-mine" style={styles.first}>
            {canMatchPlan(tabbed.builtin) ? (
              <View style={[styles.invite, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
                <Invite title="Pierwszy plan w minutę" text="Odpowiedz na 7 pytań, a dni i ćwiczenia ułożą się same.">
                  <Button size="lg" fullWidth testID="first-plan-match" onPress={() => setMatching(true)}>
                    Dobierz plan do mnie
                  </Button>
                </Invite>
              </View>
            ) : null}
            <SettingsSection>
              <Row icon={<Icon name="plans" size={19} color={c.textSub} />} label="Wybierz gotowy plan" desc="FBW, góra/dół i inne" testID="first-plan-ready" onPress={() => pickTab("builtin")} />
              <Row icon={<Icon name="plus" size={19} color={c.textSub} />} label="Ułóż własny" desc="Sam wybierasz dni i ćwiczenia" testID="first-plan-own" onPress={() => setCreating(true)} />
            </SettingsSection>
          </View>
        ) : (
          <View testID={`plans-empty-${tab}`} style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: c.textMuted }]}>{filtered ? "Nic nie pasuje" : "Brak wbudowanych planów"}</Text>
          </View>
        )
      }
      renderItem={({ item: family }) => {
        const g = shownVariant(family, who, variants[family.key]);
        const isActive = mine && g.key === activePlanKey;
        const isOpen = open.includes(family.key);
        return (
          <PlanCard
            key={family.key} // a recycled row must not keep another plan's open day
            group={g}
            family={family}
            onWho={setWho}
            onVariant={(key) => setVariants({ ...variants, [family.key]: key })}
            mine={mine}
            active={isActive}
            isOpen={isOpen}
            onToggle={isActive ? undefined : () => setPickedPlan(isOpen ? null : family.key)}
            workouts={doneWorkouts}
            canEdit={canEditPlan(g.days[0]!, userId, isAdmin)}
            onStart={(p) => start(p)}
            onContinue={activeId ? goBack : undefined}
            onCopy={() => setCopyFrom(g)}
            onEditPlan={edit}
            onEditProgram={(programId) => router.push({ pathname: "/program-edit", params: { programId } })}
            onActivate={(on) => activate(g.key, on)}
            onFavorite={() => favoriteGroup(g)}
            onNewVersion={newVersion}
            onDelete={remove}
          />
        );
      }}
    />
    {active ? (
      <RunningWorkoutDialog running={active} next={startInstead && dayTitle(startInstead)} onBack={goBack} onSwitch={() => startInstead && start(startInstead, true)} onClose={() => setStartInstead(null)} />
    ) : null}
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

/** "Dodaj do moich planów" (#402, ADR 058, ADR 065): the user names their copy of a built-in plan, prefilled with the plan's name. */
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
  const [name, setName] = useState(() => (dayNames ? programCopyName(ownPlanName(templateName, dayNames.length), dayNames, ownNames) : copyName(templateName, ownNames)));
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
    <Modal isOpen onClose={onClose} title="Dodaj do moich planów" maxWidth="sm">
      <View style={styles.menu}>
        <Text style={[styles.copyHint, { color: c.textSub }]}>
          Powstanie Twój własny plan na podstawie tego. Zmienisz w nim, co chcesz, a gotowy zostanie bez zmian.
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
          Dodaj plan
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

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 },
  block: { marginBottom: 14 },
  menu: { gap: 8 },
  searchRow: { flexDirection: "row", gap: 8 },
  sortButton: { flexDirection: "row", gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  sortText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  empty: { alignItems: "center", paddingVertical: 48 },
  copyHint: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20 },
  first: { gap: 4 },
  invite: { borderRadius: 16, borderWidth: 1, padding: 16 },
  emptyTitle: { fontFamily: fonts.dmSans[500], fontSize: 15, lineHeight: 22.5, textAlign: "center", marginBottom: 4 },
});
