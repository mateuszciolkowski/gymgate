import { memo, useMemo, useRef, useState } from "react";
import { useKeptState } from "@/hooks/useKeptState";
import { showRetryToast, showToast } from "@/utils/toast";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import type { WorkoutPlan } from "@/types";
import { Button, FilterChip, FormField, Modal, SearchField, TextField } from "@/components/ui";
import { copyName, copyNameError, defaultPlanTab, planTabs, type PlanTab } from "@/utils/planTabs";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { fuzzyMatch } from "@/utils/fuzzyMatch";
import { activeGroup, dayRowName, dayTitle, groupPlanDays, newProgramError, planKey, programCopyError, programCopyName, type PlanGroup } from "@/utils/planDays";
import { openPlans, planToolsShown, shelfOrder } from "@/utils/planShelf";
import { ownPlanName, planFamilies, shownVariant, type PlanFamily, type PlanWho } from "@/utils/planFamilies";
import { PlanMatchCard } from "@/features/workouts/components/PlanMatchCard";
import { copyBuiltInPlan } from "../startFromPlan";
import { GoalSwitch } from "./GoalSwitch";
import { PlanCard } from "./PlanCard";

type SortOption = "az" | "za" | "newest" | "oldest";

const SORTS: [SortOption, string][] = [["az", "A-Z"], ["za", "Z-A"], ["newest", "Najnowsze"], ["oldest", "Najstarsze"]];

interface PlansScreenProps {
  /** "+ Nowy plan" (ADR 070): the name from the "Nowy plan" dialog; the plan's days are added on "Edytuj plan". */
  onCreatePlan: (name: string) => void;
  onEditPlan: (plan: WorkoutPlan) => void;
  /** "Edytuj" on an own plan with days (ADR 068): its name, day order and each day. */
  onEditProgram: (programId: string) => void;
  /** Starts a workout from the plan (or opens the one already in progress). */
  onStartWorkout: (plan: WorkoutPlan) => void | Promise<void>;
}

/** "+ Nowy plan" (ADR 070): only the plan's name; its days are added on "Edytuj plan". */
function NewPlanModal({ own, onCreate, onClose }: { own: WorkoutPlan[]; onCreate: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal isOpen onClose={onClose} title="Nowy plan" maxWidth="sm">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const invalid = newProgramError(name, own);
          if (invalid) return setError(invalid);
          onCreate(name.trim());
        }}
      >
        <FormField label="Nazwa planu" error={error}>
          <TextField
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="np. FBW"
            maxLength={60}
            aria-label="Nazwa planu"
            autoFocus
          />
        </FormField>
        <Button type="submit" fullWidth>Utwórz</Button>
      </form>
    </Modal>
  );
}

interface CopyPlanModalProps {
  templateName: string;
  /** Plan with days (ADR 065): its day names; every "<name> - <day>" must be free. Null = a one-day plan. */
  dayNames: string[] | null;
  ownNames: string[];
  onCreate: (name: string, outsideGoal: boolean) => Promise<unknown>;
  onClose: () => void;
}

/** "Dodaj do moich planów" (#402, ADR 058, ADR 065): the user names their copy of a built-in plan, prefilled with the plan's name. */
function CopyPlanModal({ templateName, dayNames, ownNames, onCreate, onClose }: CopyPlanModalProps) {
  const [name, setName] = useState(() => (dayNames ? programCopyName(ownPlanName(templateName, dayNames.length), dayNames, ownNames) : copyName(templateName, ownNames)));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [outsideGoal, setOutsideGoal] = useState(false);

  const submit = async () => {
    const invalid = dayNames ? programCopyError(name, dayNames, ownNames) : copyNameError(name, ownNames);
    if (invalid) return setError(invalid);
    setBusy(true);
    try {
      await onCreate(name.trim(), outsideGoal);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się utworzyć planu");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Dodaj do moich planów" maxWidth="sm">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-[13px] m-0" style={{ color: "var(--gg-text-sub)" }}>
          Powstanie Twój własny plan na podstawie tego. Zmienisz w nim, co chcesz, a gotowy zostanie bez zmian.
        </p>
        <FormField label="Nazwa planu" error={error}>
          <TextField
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            maxLength={dayNames ? 60 : 100}
            autoFocus
          />
        </FormField>
        <GoalSwitch outsideGoal={outsideGoal} onChange={setOutsideGoal} />
        <Button type="submit" fullWidth disabled={busy}>
          {busy ? "Dodaję…" : "Dodaj plan"}
        </Button>
      </form>
    </Modal>
  );
}

export const PlansScreen = memo(function PlansScreen({ onCreatePlan, onEditPlan, onEditProgram, onStartWorkout }: PlansScreenProps) {
  const { plans: allPlans, workouts, exercises, deletePlan, duplicatePlan, createPlan, updatePlan, createPlanVersion, favoritePlan, unfavoritePlan } = useData();
  const exercisesById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const { user, setActivePlanKey } = useAuth();
  const [pickedTab, setPickedTab] = useKeptState<PlanTab | null>("plans.tab", null);
  const [search, setSearch] = useKeptState("plans.search", "");
  const [sort, setSort] = useKeptState<SortOption>("plans.sort", "az");
  /** "Dobierz plan do mnie" is open, and its plan is being saved. */
  const [matching, setMatching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSort, setShowSort] = useState(false);
  /** The plan opened beside the active one (ADR 081): undefined = nothing chosen yet, null = closed. */
  const [pickedPlan, setPickedPlan] = useKeptState<string | null | undefined>("plans.open", undefined);
  const topRef = useRef<HTMLDivElement>(null);
  /** For whom the ready plans are shown, one choice for all of them (ADR 117). */
  const [who, setWho] = useKeptState<PlanWho | null>("plans.who", null);
  /** The built-in plan being copied: one plan, or every day of a plan with days (ADR 065). */
  /** The variant shown on a ready plan with several (ADR 113), by the plan's family key. */
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [copyFrom, setCopyFrom] = useState<PlanGroup<WorkoutPlan> | null>(null);
  const [newPlanOpen, setNewPlanOpen] = useState(false);

  // The plan disappears at once and is deleted when "Cofnij" goes away (ADR 023), like a set in a workout.
  // Plans are online-only in the PWA (no offline queue), so a failed action offers "Ponów".
  const removePlan = (planId: string) => {
    deletePlan(planId).catch(() => showRetryToast("Nie udało się usunąć planu", () => removePlan(planId)));
  };
  const { pending, request, undo } = useUndoableSetDelete(removePlan);
  const plans = allPlans.filter((p) => p.id !== pending?.itemId);

  const userId = user?.id ?? "";

  const tabPlans = planTabs(plans, userId);
  // No tab picked yet: open on the first non-empty one (#123). A picked one is kept until logout.
  const activeTab = pickedTab ?? defaultPlanTab({ mine: tabPlans.mine.length, builtin: tabPlans.builtin.length });

  const tabs: { id: PlanTab; label: string }[] = [
    { id: "mine", label: `Moje · ${groupPlanDays(tabPlans.mine).length}` },
    { id: "builtin", label: `Gotowe · ${planFamilies(groupPlanDays(tabPlans.builtin)).length}` },
  ];

  // Hidden tools must not filter: a search typed on a long list does not hide plans on a short one.
  const toolsShown = planToolsShown((activeTab === "mine" ? groupPlanDays(tabPlans.mine) : planFamilies(groupPlanDays(tabPlans.builtin))).length);
  const searchText = toolsShown ? search : "";

  const sortFn = (a: WorkoutPlan, b: WorkoutPlan) => {
    if (sort === "az") return a.name.localeCompare(b.name, "pl");
    if (sort === "za") return b.name.localeCompare(a.name, "pl");
    if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  };

  // A plan matches when any of its days does, and always shows whole.
  const matches = (p: WorkoutPlan) => fuzzyMatch(p.name, searchText) || fuzzyMatch(p.shortName ?? "", searchText);
  const visiblePlans = [...tabPlans[activeTab]].sort(sortFn);

  const activeKey = user?.activePlanKey ?? null;
  const mine = activeTab === "mine";
  const groups = groupPlanDays(visiblePlans).filter((g) => g.days.some(matches));
  const shelf: PlanFamily<WorkoutPlan>[] = mine ? shelfOrder(groups, activeKey).map((g) => ({ key: g.key, name: g.name, who: [], variants: [g] })) : planFamilies(groups);
  const open = openPlans(shelf.map((g) => g.key), mine ? activeKey : null, pickedPlan);

  /** The star of a whole plan (ADR 067): a favourite plan loses it on every day, else every day gets it. */
  const toggleGroupFavorite = function toggle(days: WorkoutPlan[]) {
    const on = days.some((d) => d.isFavorite);
    Promise.all(days.filter((d) => !!d.isFavorite === on).map((d) => (on ? unfavoritePlan(d.id) : favoritePlan(d.id)))).catch(() =>
      showRetryToast("Nie udało się zmienić ulubionego", () => toggle(days)),
    );
  };

  /** One change is enough: the server writes it to every day of the plan (ADR 125). */
  const setOutsideGoal = function change(plan: WorkoutPlan, outsideGoal: boolean) {
    updatePlan(plan.id, { outsideGoal }).catch(() => showRetryToast("Nie udało się zapisać zmiany", () => change(plan, outsideGoal)));
  };

  /** "Dobierz plan do mnie" (ADR 115): the survey of Start for someone who has plans already. */
  const chooseMatched = async (day: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    setSaving(true);
    try {
      const copy = await copyBuiltInPlan(day, { plans, userId: user!.id, duplicatePlan, createPlan, activePlanKey: activeKey, setActivePlanKey }, fitted);
      setMatching(false);
      setPickedPlan(planKey(copy));
      setSearch("");
      setPickedTab("mine");
      showToast(`Plan „${copy.programName ?? copy.name}” jest w Twoich planach`);
    } catch {
      showToast("Nie udało się zapisać planu. Spróbuj ponownie.");
    } finally {
      setSaving(false);
    }
  };

  const activate = (key: string, on: boolean) => {
    setActivePlanKey(on ? key : null).catch(() => showRetryToast("Nie udało się ustawić aktywnego planu", () => activate(key, on)));
    // The new active plan moves to the top; one that stops being active stays open where it lands.
    setPickedPlan(on ? undefined : key);
    if (on) topRef.current?.scrollIntoView?.({ block: "nearest" });
  };
  const filtered = searchText !== "";

  return (
    <>
    <div className="px-5 pt-5 screen-enter max-w-2xl mx-auto wide:max-w-[1000px] wide:px-8">
      {/* Header */}
      <div ref={topRef} className="mb-4 flex items-center justify-between gap-3">
        <h1
          className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Plany
        </h1>
        <Button variant="secondary" data-tour="create" onClick={() => setNewPlanOpen(true)}>
          + Nowy plan
        </Button>
      </div>

      <div role="group" aria-label="Rodzaj planów" className="gg-tabs gg-tabs-quiet flex mb-3.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            data-tour={tab.id === "builtin" ? "ready" : undefined}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => {
              setPickedTab(tab.id);
              setPickedPlan(undefined);
            }}
            className="gg-tab flex-1 min-h-11 px-2 text-[14px] font-bold cursor-pointer transition-all"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {toolsShown && (
        <div className="flex gap-2 mb-3.5">
          <div className="flex-1 min-w-0">
            <SearchField value={search} onChange={setSearch} placeholder="Szukaj planów…" />
          </div>
          <button
            type="button"
            aria-expanded={showSort}
            onClick={() => setShowSort((v) => !v)}
            className="gg-chip gg-look-row h-12 px-3.5 rounded-xl text-[14px] font-semibold cursor-pointer flex items-center gap-2 shrink-0"
            style={{ color: "var(--gg-text)" }}
          >
            <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/>
            </svg>
            Sortuj
          </button>
        </div>
      )}
      {toolsShown && showSort && (
        <div className="flex gap-1.5 mb-3.5 flex-wrap [&>*]:flex-auto" role="group" aria-label="Sortowanie">
          {SORTS.map(([value, label]) => (
            <FilterChip key={value} quiet label={label} isActive={sort === value} onClick={() => setSort(value)} />
          ))}
        </div>
      )}

      {!mine && user && tabPlans.builtin.length > 0 && (
        <div className="mb-3.5">
          <Button variant="secondary" fullWidth data-tour="match" onClick={() => setMatching(true)}>
            Dobierz plan do mnie
          </Button>
          <Modal isOpen={matching} onClose={() => setMatching(false)} title="Dobierz plan" maxWidth="md">
            <PlanMatchCard
              plans={plans}
              exercises={exercises}
              busy={saving}
              onChoose={(day, fitted) => void chooseMatched(day, fitted)}
              onOpenPlans={() => setMatching(false)}
              onClose={() => setMatching(false)}
            />
          </Modal>
        </div>
      )}

      {shelf.length === 0 ? (
        <div className="gg-empty text-center py-12" style={{ color: "var(--gg-text-muted)" }}>
          {filtered ? (
            <p className="text-[15px] font-medium">Nic nie pasuje</p>
          ) : mine ? (
            <>
              <p className="text-[15px] font-medium mb-1">Brak planów</p>
              <p className="text-[13px]">Stwórz swój pierwszy plan treningowy</p>
            </>
          ) : (
            <p className="text-[15px] font-medium">Brak wbudowanych planów</p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {shelf.map((family) => {
            const g = shownVariant(family, who, variants[family.key]);
            const active = mine && g.key === activeKey;
            const isOpen = open.includes(family.key);
            return (
              <PlanCard
                key={family.key}
                group={g}
                family={family}
                onWho={setWho}
                onVariant={(key) => setVariants({ ...variants, [family.key]: key })}
                mine={mine}
                active={active}
                isOpen={isOpen}
                onToggle={active ? undefined : () => setPickedPlan(isOpen ? null : family.key)}
                workouts={workouts}
                exercisesById={exercisesById}
                canEdit={mine || !!user?.isAdmin}
                onStart={onStartWorkout}
                onCopy={() => setCopyFrom(g)}
                onEditPlan={onEditPlan}
                onEditProgram={onEditProgram}
                onActivate={(on) => activate(g.key, on)}
                onFavorite={() => toggleGroupFavorite(g.days)}
                onOutsideGoal={(outsideGoal) => setOutsideGoal(g.days[0]!, outsideGoal)}
                onNewVersion={(plan) => createPlanVersion(plan.id)}
                onDelete={(plan) =>
                  // The PWA deletes plans online only: say so now, not after the undo window (the plan would come back).
                  navigator.onLine ? request(plan.id, null) : showToast("Usuwanie planu wymaga internetu.")
                }
              />
            );
          })}
        </div>
      )}

      <div className="h-6" />
    </div>
    {pending && <UndoToast message="Usunięto plan" onUndo={undo} />}
    {newPlanOpen && (
      <NewPlanModal
        own={tabPlans.mine}
        onClose={() => setNewPlanOpen(false)}
        onCreate={(name) => {
          setNewPlanOpen(false);
          setPickedTab("mine");
          onCreatePlan(name);
        }}
      />
    )}
    {copyFrom && <CopyPlanModal
      key={copyFrom.key}
      templateName={copyFrom.name}
      dayNames={copyFrom.programId ? copyFrom.days.map(dayTitle) : null}
      ownNames={tabPlans.mine.map((p) => p.name)}
      onClose={() => setCopyFrom(null)}
      onCreate={async (name, outsideGoal) => {
        let key: string;
        if (copyFrom.programId) {
          // Every day joins one new plan (ADR 065), named "<name> - <day>" like the built-in one.
          const group = { programId: crypto.randomUUID(), programName: name };
          for (const day of copyFrom.days) await duplicatePlan(day.id, dayRowName(name, dayTitle(day)), group, outsideGoal);
          key = group.programId;
        } else {
          key = (await duplicatePlan(copyFrom.days[0]!.id, name, undefined, outsideGoal)).id;
        }
        // Like the starter plan (ADR 076): the first plan shows on Start at once; a plan already active stays.
        // A plan outside the weekly goal is an extra one, never active by itself (ADR 125).
        if (!outsideGoal && !activeGroup(tabPlans.mine, activeKey)) setActivePlanKey(key).catch(() => {});
        setCopyFrom(null);
        setSearch("");
        setPickedPlan(key); // the copy lands open
        setPickedTab("mine");
        showToast(`Utworzono plan „${name}”`);
      }}
    />}
    </>
  );
});
