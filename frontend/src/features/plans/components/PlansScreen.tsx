import { showRetryToast, showToast } from "@/utils/toast";
import { memo, useMemo, useState } from "react";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import type { Exercise, WorkoutPlan } from "@/types";
import { bodyPartLabel } from "@/utils/muscles";
import { mainParts } from "@/features/exercises/musclePick";
import { Button, IconButton } from "@/components/ui";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { fuzzyMatch } from "@/utils/fuzzyMatch";
import { groupPlanVersions } from "@/utils/planVersions";

type PlanTab = "favorites" | "mine" | "builtin" | "community";
type SortOption = "az" | "za" | "newest" | "oldest";

interface PlansScreenProps {
  onCreatePlan: () => void;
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
  /** Exercises by id, for the alternatives line (#295) and the body-part tags. */
  exercisesById: Map<string, Exercise>;
  isOwner: boolean;
  canEdit: boolean;
  onEdit?: () => void;
  onStart: () => void | Promise<void>;
  onDelete: () => void;
  onDuplicate: () => Promise<unknown>;
  onFavoriteToggle: () => void;
}

const PlanCard = memo(function PlanCard({ plan, exercisesById, isOwner, canEdit, onEdit, onStart, onDelete, onDuplicate, onFavoriteToggle }: PlanCardProps) {
  const muscles = getPlanMuscles(plan, exercisesById);
  const [duplicating, setDuplicating] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [starting, setStarting] = useState(false);

  const handleDuplicate = async () => {
    setDuplicating(true);
    try {
      await onDuplicate();
    } finally {
      setDuplicating(false);
    }
  };

  const handleStart = async () => {
    if (starting) return;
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
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full text-left border-none bg-transparent cursor-pointer p-0"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <h3
              className="font-barlow font-bold leading-tight line-clamp-2"
              style={{ fontSize: 17, color: "var(--gg-text)" }}
            >
              {plan.name}
            </h3>
            <p className="text-[12px] mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
              {plan.items.length} {plan.items.length === 1 ? "ćwiczenie" : plan.items.length < 5 ? "ćwiczenia" : "ćwiczeń"}
              {plan.isPublic && (
                <span className="ml-2" style={{ color: "var(--gg-a1)" }}>• Publiczny</span>
              )}
              {plan.shortName && plan.shortName !== plan.name && <span className="ml-2">• Skrót: {plan.shortName}</span>}
            </p>
          </div>
          <svg className="gg-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              color: "var(--gg-text-muted)",
              flexShrink: 0,
              marginTop: 3,
              transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.2s",
            }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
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
      </button>

      {expanded && plan.items.length > 0 && (
        <div
          className="mt-2 mb-3"
          style={{
            borderTop: "1px solid var(--gg-border)",
            paddingTop: 10,
          }}
        >
          {plan.items.map((item, index) => {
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

      <Button fullWidth className="mt-2" onClick={handleStart} disabled={starting}>
        Rozpocznij trening
      </Button>

      <div className="flex gap-2 mt-2">
        {canEdit && onEdit && (
          <Button variant="secondary" size="sm" className="flex-1 min-w-0" onClick={onEdit}>
            Edytuj
          </Button>
        )}

        {!isOwner && (
          <Button
            variant="secondary"
            size="sm"
            className="flex-1 min-w-0"
            onClick={handleDuplicate}
            disabled={duplicating}
            aria-label="Duplikuj do moich"
          >
            {duplicating ? "Kopiowanie…" : "Duplikuj"}
          </Button>
        )}

        <IconButton
          label={plan.isFavorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}
          title={plan.isFavorite ? "Usuń z ulubionych" : "Dodaj do ulubionych"}
          size={38}
          onClick={onFavoriteToggle}
          style={{ color: plan.isFavorite ? "var(--gg-a1)" : "var(--gg-text-muted)", fontSize: 18 }}
        >
          {plan.isFavorite ? "★" : "☆"}
        </IconButton>

        {canEdit && (
          <IconButton label="Usuń plan" size={38} onClick={onDelete} style={{ color: "var(--gg-error)" }}>
            <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
              <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
            </svg>
          </IconButton>
        )}
      </div>
    </div>
  );
});

export const PlansScreen = memo(function PlansScreen({ onCreatePlan, onEditPlan, onStartWorkout }: PlansScreenProps) {
  const { plans: allPlans, exercises, deletePlan, duplicatePlan, favoritePlan, unfavoritePlan } = useData();
  const exercisesById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<PlanTab>("favorites");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("az");
  const [showFilters, setShowFilters] = useState(false);
  // Heads of the version groups whose older versions are open (#338).
  const [openOlder, setOpenOlder] = useState<Set<string>>(new Set());

  // The plan disappears at once and is deleted when "Cofnij" goes away (ADR 023), like a set in a workout.
  // Plans are online-only in the PWA (no offline queue), so a failed action offers "Ponów".
  const removePlan = (planId: string) => {
    deletePlan(planId).catch(() => showRetryToast("Nie udało się usunąć planu", () => removePlan(planId)));
  };
  const { pending, request, undo } = useUndoableSetDelete(removePlan);
  const plans = allPlans.filter((p) => p.id !== pending?.itemId);

  const userId = user?.id ?? "";

  const tabPlans: Record<PlanTab, WorkoutPlan[]> = {
    favorites: plans.filter((p) => p.isFavorite),
    mine: plans.filter((p) => p.creatorUserId === userId),
    builtin: plans.filter((p) => p.creatorUserId === null),
    community: plans.filter((p) => p.creatorUserId !== null && p.creatorUserId !== userId && p.isPublic),
  };

  const tabs: { id: PlanTab; label: string }[] = [
    { id: "favorites", label: "Ulubione" },
    { id: "mine", label: "Moje" },
    { id: "builtin", label: "Gotowe" },
    { id: "community", label: "Społeczność" },
  ];

  const sortFn = (a: WorkoutPlan, b: WorkoutPlan) => {
    if (sort === "az") return a.name.localeCompare(b.name, "pl");
    if (sort === "za") return b.name.localeCompare(a.name, "pl");
    if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  };

  const visiblePlans = tabPlans[activeTab]
    .filter((p) => fuzzyMatch(p.name, search) || fuzzyMatch(p.shortName ?? "", search))
    .sort(sortFn);

  // Built-in plans come in versions ("… - v1" to "… - v4"): only the newest shows, the older ones sit under a toggle (#338).
  const groups = activeTab === "builtin" ? groupPlanVersions(visiblePlans) : visiblePlans.map((plan) => ({ plan, older: [] as WorkoutPlan[] }));
  const toggleOlder = (id: string) =>
    setOpenOlder((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <>
    <div className="px-5 pt-5 screen-enter">
      {/* Header */}
      <div className="mb-5">
        <h1
          className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Plany
        </h1>
      </div>

      {/* Star hint */}
      <div
        className="gg-banner gg-look-row flex items-center gap-2 rounded-[12px] px-4 py-3 mb-4"
      >
        <span className="gg-row-marker" style={{ color: "var(--gg-a1)", fontSize: 16, flexShrink: 0 }}>★</span>
        <p className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          Zaznacz gwiazdkę przy planie, aby móc wybrać go podczas tworzenia treningu
        </p>
      </div>

      {/* CTA */}
      <Button
        size="lg"
        fullWidth
        className="mb-4"
        onClick={onCreatePlan}
        icon={
          <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gg-on-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="4" x2="12" y2="20"/>
            <line x1="4" y1="12" x2="20" y2="12"/>
          </svg>
        }
      >
        Stwórz nowy plan
      </Button>

      {/* Tabs */}
      <div
        className="flex mb-4 p-1 rounded-[12px]"
        style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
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
          {activeTab === "favorites" ? (
            <>
              <p className="text-[15px] font-medium mb-1">Brak ulubionych</p>
              <p className="text-[13px]">Kliknij ★ przy planie, aby dodać do ulubionych</p>
            </>
          ) : activeTab === "mine" ? (
            <>
              <p className="text-[15px] font-medium mb-1">Brak planów</p>
              <p className="text-[13px]">Stwórz swój pierwszy plan treningowy</p>
            </>
          ) : activeTab === "builtin" ? (
            <p className="text-[15px] font-medium">Brak wbudowanych planów</p>
          ) : (
            <p className="text-[15px] font-medium">Brak publicznych planów społeczności</p>
          )}
        </div>
      ) : (
        <div>
          {groups.map(({ plan: head, older }) => {
            const open = openOlder.has(head.id);
            return (
              <div key={head.id}>
                {[head, ...(open ? older : [])].map((plan) => {
                  const isOwner = plan.creatorUserId === userId;
                  const canEdit = isOwner || (!!user?.isAdmin && plan.creatorUserId === null);
                  return (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      exercisesById={exercisesById}
                      isOwner={isOwner}
                      canEdit={canEdit}
                      onEdit={canEdit ? () => onEditPlan(plan) : undefined}
                      onStart={() => onStartWorkout(plan)}
                      onDelete={() =>
                        // The PWA deletes plans online only: say so now, not after the undo window (the plan would come back).
                        navigator.onLine ? request(plan.id, null) : showToast("Usuwanie planu wymaga internetu.")
                      }
                      onDuplicate={function duplicate() {
                        return duplicatePlan(plan.id).catch(() => showRetryToast("Nie udało się zduplikować planu", () => void duplicate()));
                      }}
                      onFavoriteToggle={function toggle() {
                        (plan.isFavorite ? unfavoritePlan(plan.id) : favoritePlan(plan.id)).catch(() =>
                          showRetryToast("Nie udało się zmienić ulubionego", toggle),
                        );
                      }}
                    />
                  );
                })}
                {older.length > 0 && (
                  <Button variant="secondary" size="sm" fullWidth className="mb-3" aria-expanded={open} onClick={() => toggleOlder(head.id)}>
                    {open ? "Ukryj starsze wersje" : `Pokaż starsze wersje (${older.length})`}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="h-6" />
    </div>
    {pending && <UndoToast message="Usunięto plan" onUndo={undo} />}
    </>
  );
});
