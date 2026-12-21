import { showRetryToast, showToast } from "@/utils/toast";
import { memo, useMemo, useState, type ReactNode } from "react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import type { Exercise, WorkoutPlan } from "@/types";
import { bodyPartLabel } from "@/utils/muscles";
import { mainParts } from "@/features/exercises/musclePick";
import { Button, FilterChip, FormField, IconButton, Modal, TextField } from "@/components/ui";
import { AUDIENCE_FILTERS, AUDIENCE_LABEL, byAudience, copyName, copyNameError, defaultPlanTab, planTabs, type AudienceFilter, type PlanTab } from "@/utils/planTabs";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { fuzzyMatch } from "@/utils/fuzzyMatch";
import { supersetLabels } from "@/utils/superset";
import { planVersionLabel } from "../planVersion";
import { dayOrderChanges, dayRowName, dayTitle, groupPlanDays, planKey, programCopyError, programCopyName, type PlanGroup } from "@/utils/planDays";
import { NewVersionConfirm } from "./NewVersionConfirm";

type SortOption = "az" | "za" | "newest" | "oldest";

interface PlansScreenProps {
  /** `programName` (ADR 065): "+ Dodaj dzień" opens the form as a new day of that plan. */
  onCreatePlan: (programName?: string) => void;
  onEditPlan: (plan: WorkoutPlan) => void;
  /** Starts a workout from the plan (or opens the one already in progress). */
  onStartWorkout: (plan: WorkoutPlan) => void | Promise<void>;
}

/** Main body parts of the plan's exercises (the full exercise when known, else the plan row's own groups). */
function getPlanMuscles(plan: WorkoutPlan, exercisesById: Map<string, Exercise>): string[] {
  const all = plan.items.flatMap((i) => mainParts(exercisesById.get(i.exerciseId) ?? i.exercise));
  return [...new Set(all)].slice(0, 3);
}

interface PlanCardProps {
  plan: WorkoutPlan;
  /** The day's name inside a plan with days (ADR 065); the plan's name otherwise. */
  title?: string;
  /** Exercises by id, for the alternatives line (#295) and the body-part tags. */
  exercisesById: Map<string, Exercise>;
  canEdit: boolean;
  onEdit?: () => void;
  /** Missing on a day of a built-in plan with days: the plan's card copies all of them (ADR 065). */
  onStart?: () => void | Promise<void>;
  /** Built-in plan (ADR 058): a template; its main action makes the user's own copy instead of starting a workout. */
  onCopy?: () => void;
  onDelete: () => void;
  onNewVersion: () => Promise<unknown>;
  /** Missing on a day inside a plan with days: the plan's card has the one star (ADR 067). */
  onFavoriteToggle?: () => void;
  /** Before the title: the drag handle of a day in "Moje" (ADR 067). */
  leading?: ReactNode;
  /** Beside the main action: "Ustaw jako aktywny" in "Moje" (ADR 067). */
  extra?: ReactNode;
}

const PlanCard = memo(function PlanCard({ plan, title, exercisesById, canEdit, onEdit, onStart, onCopy, onDelete, onNewVersion, onFavoriteToggle, leading, extra }: PlanCardProps) {
  const muscles = getPlanMuscles(plan, exercisesById);
  const [expanded, setExpanded] = useState(false);
  const [starting, setStarting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const versionLabel = planVersionLabel(plan.currentVersion);

  const handleStart = async () => {
    if (starting || !onStart) return;
    setStarting(true);
    try {
      await onStart();
    } catch {
      // the caller reports the error; unlock the button for a retry
    } finally {
      setStarting(false);
    }
  };

  return (
    <div
      className="gg-card gg-look-plan"
      style={{
        padding: "18px 18px 14px",
        marginBottom: 12,
      }}
    >
      <div className="flex items-start gap-2 mb-2">
        {leading}
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex-1 min-w-0 text-left border-none bg-transparent cursor-pointer p-0"
        >
          <h3
            className="font-barlow font-bold leading-tight line-clamp-2"
            style={{ fontSize: 17, color: "var(--gg-text)" }}
          >
            {title ?? plan.name}
          </h3>
          <p className="text-[12px] mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
            {plan.items.length} {plan.items.length === 1 ? "ćwiczenie" : plan.items.length < 5 ? "ćwiczenia" : "ćwiczeń"}
            {versionLabel && <span className="ml-2" data-testid={`plan-version-${plan.id}`}>• {versionLabel}</span>}
            {onCopy && <span className="ml-2" data-testid={`plan-audience-${plan.id}`}>• {AUDIENCE_LABEL[plan.audience ?? "UNISEX"]}</span>}
            {plan.shortName && plan.shortName !== plan.name && <span className="ml-2">• Skrót: {plan.shortName}</span>}
          </p>
        </button>
        {onFavoriteToggle && <FavoriteStar on={!!plan.isFavorite} onToggle={onFavoriteToggle} />}
      </div>

      {muscles.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-1">
            {muscles.map((m) => (
              <span
                key={m}
                className="gg-chip gg-look-row text-label font-medium px-2 py-0.5 rounded-full"
                style={{ color: "var(--gg-text-sub)" }}
              >
                {bodyPartLabel(m)}
              </span>
            ))}
          </div>
        )}

      {expanded && plan.items.length > 0 && (
        <div
          className="mt-2 mb-3"
          style={{
            borderTop: "1px solid var(--gg-border)",
            paddingTop: 10,
          }}
        >
          {plan.items.map((item, index) => {
            const supersetLabel = supersetLabels(plan.items)[index];
            const alternatives = (item.alternativeExerciseIds ?? []).flatMap((id) => exercisesById.get(id)?.name ?? []);
            return (
            <div
              key={item.id}
              className="gg-list-row flex items-baseline gap-2 py-1"
            >
              <span
                className="gg-index text-label font-bold w-5 text-right flex-shrink-0"
                style={{ color: "var(--gg-text-muted)" }}
              >
                {index + 1}.
              </span>
              <div className="min-w-0">
                <span className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
                  {item.exercise.name}
                </span>
                {supersetLabel && (
                  <span
                    data-testid={`plan-preview-superset-${item.id}`}
                    aria-label={`Superseria ${supersetLabel}`}
                    className="gg-chip gg-look-row text-label num-tabular font-bold px-1.5 py-0.5 rounded-lg ml-2"
                    style={{ color: "var(--gg-a2)" }}
                  >
                    {supersetLabel}
                  </span>
                )}
                {alternatives.length > 0 && (
                  <p className="text-label m-0" style={{ color: "var(--gg-text-muted)" }}>
                    Zamiennie: {alternatives.join(", ")}
                  </p>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      <div className="flex gap-2 mt-2">
        {onCopy ? (
          <Button className="flex-1 min-w-0" onClick={onCopy}>
            Zacznij z tym planem
          </Button>
        ) : onStart ? (
          <Button className="flex-1 min-w-0" onClick={handleStart} disabled={starting}>
            Rozpocznij trening
          </Button>
        ) : (
          <span className="flex-1" />
        )}
        {extra}
        {canEdit && (
          <IconButton label="Więcej" size={44} onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
            <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, fontWeight: 700 }}>⋯</span>
          </IconButton>
        )}
      </div>

      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={plan.name} maxWidth="sm">
        <div className="flex flex-col gap-2">
          {canEdit && onEdit && (
            <Button variant="secondary" fullWidth onClick={() => { setMenuOpen(false); onEdit(); }}>
              Edytuj
            </Button>
          )}
          {canEdit && (
            <Button variant="secondary" fullWidth onClick={() => { setMenuOpen(false); setVersionOpen(true); }}>
              Utwórz nową wersję
            </Button>
          )}
          {canEdit && (
            <Button variant="danger" fullWidth onClick={() => { setMenuOpen(false); onDelete(); }}>
              Usuń plan
            </Button>
          )}
        </div>
      </Modal>
      <NewVersionConfirm isOpen={versionOpen} onConfirm={onNewVersion} onClose={() => setVersionOpen(false)} />
    </div>
  );
});

function FavoriteStar({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const label = on ? "Usuń z ulubionych" : "Dodaj do ulubionych";
  return (
    <IconButton
      label={label}
      title={label}
      size={44}
      variant="ghost"
      onClick={onToggle}
      style={{ color: on ? "var(--gg-a1)" : "var(--gg-text-muted)", fontSize: 22, marginTop: -8, marginRight: -10 }}
    >
      {on ? "★" : "☆"}
    </IconButton>
  );
}

/** "Ustaw jako aktywny" (ADR 067): the active plan's days show on Start; tapping "Aktywny" clears it. */
function ActiveButton({ planKey, active, onToggle }: { planKey: string; active: boolean; onToggle: () => void }) {
  return (
    <Button variant={active ? "primary" : "secondary"} aria-pressed={active} data-testid={`plan-active-${planKey}`} onClick={onToggle}>
      {active ? "Aktywny" : "Ustaw jako aktywny"}
    </Button>
  );
}

/** A day of an own plan with days, reordered by its handle (ADR 067). */
function SortableDay({ id, children }: { id: string; children: (handle: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const handle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      aria-label="Przeciągnij, aby zmienić kolejność"
      className="hit-44 flex items-center justify-center border-none bg-transparent cursor-grab p-0 flex-shrink-0"
      style={{ color: "var(--gg-text-muted)", touchAction: "none", fontSize: 18, lineHeight: 1 }}
    >
      ⠿
    </button>
  );
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}>
      {children(handle)}
    </div>
  );
}

const isFavoriteGroup = (g: PlanGroup<WorkoutPlan>) => g.days.some((d) => d.isFavorite);

interface CopyPlanModalProps {
  templateName: string;
  /** Plan with days (ADR 065): its day names; every "<name> - <day>" must be free. Null = a one-day plan. */
  dayNames: string[] | null;
  ownNames: string[];
  onCreate: (name: string) => Promise<unknown>;
  onClose: () => void;
}

/** "Zacznij z tym planem" (#402, ADR 058, ADR 065): the user names their copy of a built-in plan, prefilled with the plan's name. */
function CopyPlanModal({ templateName, dayNames, ownNames, onCreate, onClose }: CopyPlanModalProps) {
  const [name, setName] = useState(() => (dayNames ? programCopyName(templateName, dayNames, ownNames) : copyName(templateName, ownNames)));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const invalid = dayNames ? programCopyError(name, dayNames, ownNames) : copyNameError(name, ownNames);
    if (invalid) return setError(invalid);
    setBusy(true);
    try {
      await onCreate(name.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się utworzyć planu");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Zacznij z tym planem" maxWidth="sm">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-[13px] m-0" style={{ color: "var(--gg-text-sub)" }}>
          Plan trafi do „Moje”. Trenujesz na nim i możesz go zmieniać pod siebie.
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
        <Button type="submit" fullWidth disabled={busy}>
          {busy ? "Tworzenie…" : "Utwórz plan"}
        </Button>
      </form>
    </Modal>
  );
}

export const PlansScreen = memo(function PlansScreen({ onCreatePlan, onEditPlan, onStartWorkout }: PlansScreenProps) {
  const { plans: allPlans, exercises, deletePlan, duplicatePlan, createPlanVersion, favoritePlan, unfavoritePlan, updatePlan } = useData();
  const exercisesById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const { user, setActivePlanKey } = useAuth();
  /** Day order shown while a drag's new order is being saved (the plan update is not optimistic). */
  const [dayOrderShown, setDayOrderShown] = useState<Record<string, string[]>>({});
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [pickedTab, setPickedTab] = useState<PlanTab | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("az");
  const [showFilters, setShowFilters] = useState(false);
  const [audience, setAudience] = useState<AudienceFilter>("all");
  /** The built-in plan being copied: one plan, or every day of a plan with days (ADR 065). */
  const [copyFrom, setCopyFrom] = useState<PlanGroup<WorkoutPlan> | null>(null);

  // The plan disappears at once and is deleted when "Cofnij" goes away (ADR 023), like a set in a workout.
  // Plans are online-only in the PWA (no offline queue), so a failed action offers "Ponów".
  const removePlan = (planId: string) => {
    deletePlan(planId).catch(() => showRetryToast("Nie udało się usunąć planu", () => removePlan(planId)));
  };
  const { pending, request, undo } = useUndoableSetDelete(removePlan);
  const plans = allPlans.filter((p) => p.id !== pending?.itemId);

  const userId = user?.id ?? "";

  const tabPlans = planTabs(plans, userId);
  // No tab picked yet: open on the first non-empty one (#123). Nothing is remembered.
  const activeTab = pickedTab ?? defaultPlanTab({ mine: tabPlans.mine.length, builtin: tabPlans.builtin.length });

  const tabs: { id: PlanTab; label: string }[] = [
    { id: "mine", label: `Moje · ${groupPlanDays(tabPlans.mine).length}` },
    { id: "builtin", label: `Gotowe · ${groupPlanDays(tabPlans.builtin).length}` },
  ];

  const sortFn = (a: WorkoutPlan, b: WorkoutPlan) => {
    if (sort === "az") return a.name.localeCompare(b.name, "pl");
    if (sort === "za") return b.name.localeCompare(a.name, "pl");
    if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  };

  const visiblePlans = (activeTab === "builtin" ? byAudience(tabPlans.builtin, audience) : tabPlans.mine)
    .filter((p) => fuzzyMatch(p.name, search) || fuzzyMatch(p.shortName ?? "", search))
    .sort(sortFn);

  // A plan with days is one unit: favourite when any day is, so it never splits across the sections (ADR 067).
  const visibleGroups = groupPlanDays(visiblePlans);
  const favoriteGroups = visibleGroups.filter(isFavoriteGroup);
  const otherGroups = visibleGroups.filter((g) => !isFavoriteGroup(g));
  // Section labels only when there is something to tell apart (#123).
  const sections = favoriteGroups.length > 0 && otherGroups.length > 0
    ? [{ key: "fav", label: "Ulubione", list: favoriteGroups }, { key: "rest", label: "Pozostałe", list: otherGroups }]
    : [{ key: "all", label: null, list: visibleGroups }];

  /** The star of a whole plan (ADR 067): a favourite plan loses it on every day, else every day gets it. */
  const toggleGroupFavorite = function toggle(days: WorkoutPlan[]) {
    const on = days.some((d) => d.isFavorite);
    Promise.all(days.filter((d) => !!d.isFavorite === on).map((d) => (on ? unfavoritePlan(d.id) : favoritePlan(d.id)))).catch(() =>
      showRetryToast("Nie udało się zmienić ulubionego", () => toggle(days)),
    );
  };

  const activeKey = user?.activePlanKey ?? null;
  const activeButton = (key: string) => (
    <ActiveButton
      planKey={key}
      active={key === activeKey}
      onToggle={function toggle() {
        const next = key === activeKey ? null : key;
        setActivePlanKey(next).catch(() => showRetryToast("Nie udało się ustawić aktywnego planu", toggle));
      }}
    />
  );

  /** Saves the days' new order after a drop (ADR 067); only the days whose dayOrder changes are written. */
  const saveDayOrder = function save(group: PlanGroup<WorkoutPlan>, ids: string[]) {
    const programId = group.programId!;
    setDayOrderShown((shown) => ({ ...shown, [programId]: ids }));
    const done = () =>
      setDayOrderShown((shown) => {
        const rest = { ...shown };
        delete rest[programId];
        return rest;
      });
    Promise.all(dayOrderChanges(group.days, ids).map((c) => updatePlan(c.id, { dayOrder: c.dayOrder })))
      .then(done)
      .catch(() => {
        done();
        showRetryToast("Nie udało się zmienić kolejności dni", () => save(group, ids));
      });
  };

  const orderedDays = (g: PlanGroup<WorkoutPlan>) => {
    const ids = g.programId ? dayOrderShown[g.programId] : undefined;
    return ids ? ids.flatMap((id) => g.days.find((d) => d.id === id) ?? []) : g.days;
  };

  const renderCard = (plan: WorkoutPlan, inGroup?: boolean, leading?: ReactNode) => {
    const canEdit = plan.creatorUserId === userId || (!!user?.isAdmin && plan.creatorUserId === null);
    const builtin = plan.creatorUserId === null;
    return (
      <PlanCard
        key={plan.id}
        plan={plan}
        title={inGroup ? dayTitle(plan) : undefined}
        exercisesById={exercisesById}
        canEdit={canEdit}
        onEdit={canEdit ? () => onEditPlan(plan) : undefined}
        onStart={builtin && inGroup ? undefined : () => onStartWorkout(plan)}
        onCopy={builtin && !inGroup ? () => setCopyFrom({ key: plan.id, programId: null, name: plan.name, days: [plan] }) : undefined}
        onDelete={() =>
          // The PWA deletes plans online only: say so now, not after the undo window (the plan would come back).
          navigator.onLine ? request(plan.id, null) : showToast("Usuwanie planu wymaga internetu.")
        }
        onNewVersion={() => createPlanVersion(plan.id)}
        onFavoriteToggle={inGroup ? undefined : () => toggleGroupFavorite([plan])}
        leading={leading}
        extra={activeTab === "mine" && !inGroup ? activeButton(planKey(plan)) : undefined}
      />
    );
  };

  return (
    <>
    <div className="px-5 pt-5 screen-enter">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1
          className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Plany
        </h1>
        <Button onClick={() => onCreatePlan()}>
          + Nowy plan
        </Button>
      </div>

      {/* Tabs */}
      <div
        className="flex mb-4 p-1 rounded-[12px]"
        style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setPickedTab(tab.id)}
            className="flex-1 text-[13px] font-bold rounded-[12px] border-none cursor-pointer transition-all"
            style={{
              padding: "8px 0",
              background: activeTab === tab.id ? "var(--gg-surface)" : "transparent",
              color: activeTab === tab.id ? "var(--gg-text)" : "var(--gg-text-muted)",
              boxShadow: activeTab === tab.id ? "0 1px 4px rgba(0,0,0,0.2)" : "none",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Sort */}
      <div className="flex gap-2 mb-4">
        <div className="gg-input gg-look-row flex-1 min-w-0 flex items-center gap-2 rounded-[12px] px-3" style={{ height: 38 }}>
          <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)", flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj planów…"
            className="flex-1 min-w-0 bg-transparent border-none outline-none text-[13px]"
            style={{ color: "var(--gg-text)" }}
          />
          {search && (
            <button onClick={() => setSearch("")} className="hit-44 border-none bg-transparent cursor-pointer p-0" style={{ color: "var(--gg-text-muted)", fontSize: 16, lineHeight: 1 }}>×</button>
          )}
        </div>
        <button
          onClick={() => setShowFilters((v) => !v)}
          className="flex items-center justify-center rounded-[12px] border-none cursor-pointer gap-1 px-3 text-[12px] font-bold"
          style={{ background: showFilters ? "var(--gg-a1)" : "var(--gg-surface2)", border: "1px solid var(--gg-border)", color: showFilters ? "var(--gg-on-accent)" : "var(--gg-text-sub)", height: 38, flexShrink: 0 }}
        >
          <svg className="gg-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/>
          </svg>
          Sortuj
        </button>
      </div>

      {activeTab === "builtin" && (
        <div className="flex gap-2 mb-4 overflow-x-auto" role="group" aria-label="Dla kogo">
          {AUDIENCE_FILTERS.map(([value, label]) => (
            <FilterChip key={value} label={label} isActive={audience === value} onClick={() => setAudience(value)} />
          ))}
        </div>
      )}

      {showFilters && (
        <div className="flex gap-2 mb-4 flex-wrap">
          {([ ["az", "A–Z"], ["za", "Z–A"], ["newest", "Najnowsze"], ["oldest", "Najstarsze"] ] as [SortOption, string][]).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setSort(val)}
              className="text-[12px] font-bold rounded-[12px] border-none cursor-pointer px-3 py-1.5"
              style={{ background: sort === val ? "var(--gg-a1)" : "var(--gg-surface2)", color: sort === val ? "var(--gg-on-accent)" : "var(--gg-text-sub)", border: "1px solid var(--gg-border)" }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Plan list */}
      {visiblePlans.length === 0 ? (
        <div
          className="gg-empty text-center py-12"
          style={{ color: "var(--gg-text-muted)" }}
        >
          {activeTab === "mine" ? (
            <>
              <p className="text-[15px] font-medium mb-1">Brak planów</p>
              <p className="text-[13px]">Stwórz swój pierwszy plan treningowy</p>
            </>
          ) : (
            <p className="text-[15px] font-medium">Brak wbudowanych planów</p>
          )}
        </div>
      ) : (
        <div>
          {sections.map(({ key, label, list }) => (
            <section key={key} aria-label={label ?? undefined}>
              {label && (
                <h2 className="text-label font-bold uppercase tracking-wider mb-2" style={{ color: "var(--gg-text-muted)" }}>
                  {label}
                </h2>
              )}
              {list.map((g) =>
                g.programId ? (
                  <section
                    key={g.key}
                    data-testid={`program-${g.programId}`}
                    aria-label={g.name}
                    className="gg-card gg-look-plan"
                    style={{ padding: "16px 14px 6px", marginBottom: 12 }}
                  >
                    <div className="flex items-start gap-2 mb-3 px-1">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-barlow font-bold leading-tight m-0" style={{ fontSize: 19, color: "var(--gg-text)" }}>{g.name}</h3>
                        <p className="text-[12px] m-0 mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
                          {g.days.length} {g.days.length === 1 ? "dzień" : "dni"}
                          {activeTab === "builtin" && <span className="ml-2">• {AUDIENCE_LABEL[g.days[0]?.audience ?? "UNISEX"]}</span>}
                        </p>
                      </div>
                      <FavoriteStar on={isFavoriteGroup(g)} onToggle={() => toggleGroupFavorite(g.days)} />
                    </div>
                    <div className="flex flex-wrap gap-2 mb-3 px-1">
                      {activeTab === "builtin" ? (
                        <Button onClick={() => setCopyFrom(g)}>Zacznij z tym planem</Button>
                      ) : (
                        <>
                          {activeButton(g.programId)}
                          <Button variant="secondary" onClick={() => onCreatePlan(g.name)}>+ Dzień</Button>
                        </>
                      )}
                    </div>
                    {activeTab === "builtin" ? (
                      g.days.map((d) => renderCard(d, true))
                    ) : (
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={({ active, over }: DragEndEvent) => {
                          const ids = orderedDays(g).map((d) => d.id);
                          const from = ids.indexOf(String(active.id));
                          const to = over ? ids.indexOf(String(over.id)) : -1;
                          if (from < 0 || to < 0 || from === to) return;
                          saveDayOrder(g, arrayMove(ids, from, to));
                        }}
                      >
                        <SortableContext items={orderedDays(g).map((d) => d.id)} strategy={verticalListSortingStrategy}>
                          {orderedDays(g).map((d) => (
                            <SortableDay key={d.id} id={d.id}>
                              {(handle) => renderCard(d, true, handle)}
                            </SortableDay>
                          ))}
                        </SortableContext>
                      </DndContext>
                    )}
                  </section>
                ) : (
                  renderCard(g.days[0]!)
                ),
              )}
            </section>
          ))}
        </div>
      )}

      <div className="h-6" />
    </div>
    {pending && <UndoToast message="Usunięto plan" onUndo={undo} />}
    {copyFrom && <CopyPlanModal
      key={copyFrom.key}
      templateName={copyFrom.name}
      dayNames={copyFrom.programId ? copyFrom.days.map(dayTitle) : null}
      ownNames={tabPlans.mine.map((p) => p.name)}
      onClose={() => setCopyFrom(null)}
      onCreate={async (name) => {
        if (copyFrom.programId) {
          // Every day joins one new plan (ADR 065), named "<name> - <day>" like the built-in one.
          const group = { programId: crypto.randomUUID(), programName: name };
          for (const day of copyFrom.days) await duplicatePlan(day.id, dayRowName(name, dayTitle(day)), group);
        } else {
          await duplicatePlan(copyFrom.days[0]!.id, name);
        }
        setCopyFrom(null);
        setSearch("");
        setPickedTab("mine");
        showToast(`Utworzono plan „${name}”`);
      }}
    />}
    </>
  );
});
