import { useState, useMemo, type ReactNode } from "react";
import { useData } from "@/contexts/data";
import type { Exercise, ExerciseStats, Workout } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { doneExercises, exerciseHasMuscle, exerciseMatchesQuery, exerciseRank, lastWorkoutLabel, lastWorkoutPicks, splitRecent } from "@/utils/exerciseSearch";
import { similarExercises } from "@/utils/muscles";
import { familyVersions, muscleFilterLabel, visibleTo } from "../musclePick";
import { ExerciseItem } from "./ExerciseItem";
import { MusclePickerModal } from "./MusclePickerModal";

const NO_STATS: ExerciseStats[] = [];
const NO_WORKOUTS: Workout[] = [];

interface ExerciseListProps {
  mode: "select" | "manage";
  onSelectExercise?: (exerciseId: string) => void;
  excludeExerciseIds?: string[];
  /** Picking an alternative for this exercise: its other versions (same family), then similar exercises come first (#304). */
  familyOf?: string;
  /** Show exactly this list (another person's exercises, ADR 074), without the signed-in user's own ones, stats and history. */
  exercises?: Exercise[];
}

export function ExerciseList({
  mode,
  onSelectExercise,
  excludeExerciseIds = [],
  familyOf,
  exercises: given,
}: ExerciseListProps) {
  const [picked, setPicked] = useState<string[]>([]);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [showOnlyMyExercises, setShowOnlyMyExercises] = useState(false);
  const [onlyDone, setOnlyDone] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const data = useData();
  const allExercises = given ?? data.exercises;
  const allStats = given ? NO_STATS : data.stats;
  const workouts = given ? NO_WORKOUTS : (data.workouts ?? NO_WORKOUTS);
  const loading = data.isLoading;
  const { user } = useAuth();
  const statsById = useMemo(() => new Map(allStats.map((s) => [s.exerciseId, s])), [allStats]);
  const lastUsed = useMemo(() => new Map(allStats.map((s) => [s.exerciseId, s.lastWorkoutDate])), [allStats]);

  const exercises = useMemo(() => allExercises.filter((ex) => exerciseHasMuscle(ex, picked)), [allExercises, picked]);

  const filtered = useMemo(() => {
    let list = [...exercises];

    if (user && !given) list = list.filter((ex) => visibleTo(ex, user.id));

    if (mode === "select" && excludeExerciseIds.length > 0) {
      list = list.filter((ex) => !excludeExerciseIds.includes(ex.id));
    }

    if (searchQuery.trim()) {
      list = list.filter((ex) => exerciseMatchesQuery(ex, searchQuery));
    }

    if (showOnlyMyExercises && user) {
      list = list.filter((ex) => String(ex.creator?.id) === String(user.id));
    }

    // Primary-group matches first, then secondary-only ones; A-Z inside.
    const rank = new Map(list.map((ex) => [ex, exerciseRank(ex, searchQuery, picked)]));
    list.sort((a, b) => rank.get(a)! - rank.get(b)! || a.name.localeCompare(b.name, "pl"));
    // "Wykonywane": only done exercises, last done first (#304).
    return onlyDone ? doneExercises(list, lastUsed) : list;
  }, [exercises, excludeExerciseIds, searchQuery, showOnlyMyExercises, user, given, mode, picked, onlyDone, lastUsed]);

  // For an alternative: other versions, then exercises on the same main muscles, each within the current results.
  const { versions, similar } = useMemo(() => {
    const of = allExercises.find((e) => e.id === familyOf);
    const versionIds = new Set(familyVersions(allExercises, of, given ? undefined : user?.id).map((e) => e.id));
    const visible = given ?? allExercises.filter((e) => visibleTo(e, user?.id));
    const inResults = new Map(filtered.map((e) => [e.id, e]));
    return {
      versions: filtered.filter((e) => versionIds.has(e.id)),
      // Most similar first, as the app shows them (not A-Z).
      similar: (of ? similarExercises(of, visible) : [])
        .map((e) => inResults.get(e.id))
        .filter((e): e is (typeof filtered)[number] => e !== undefined && !versionIds.has(e.id)),
    };
  }, [allExercises, familyOf, given, user?.id, filtered]);
  // "Z ostatniego treningu": the exercises of the last completed workout with what was logged (#340), only in the plain picker.
  const plain = !(searchQuery.trim() || picked.length > 0 || onlyDone);
  const lastWorkout = useMemo(() => {
    if (mode !== "select" || familyOf || !plain) return [];
    const bodyweight = new Set(allExercises.filter((e) => e.equipment === "BODYWEIGHT").map((e) => e.id));
    const byId = new Map(filtered.map((e) => [e.id, e]));
    return lastWorkoutPicks(workouts, bodyweight, new Set(excludeExerciseIds))
      .filter((p) => byId.has(p.exerciseId))
      .map((p) => ({ exercise: byId.get(p.exerciseId)!, summary: p.summary }));
  }, [mode, familyOf, plain, allExercises, filtered, workouts, excludeExerciseIds]);
  // While searching, filtering by muscle or by "Wykonywane" only the results show, without "Ostatnio używane".
  const { recent, rest } = useMemo(() => {
    const inLast = new Set(lastWorkout.map((l) => l.exercise.id));
    const others = filtered.filter((e) => !versions.includes(e) && !similar.includes(e) && !inLast.has(e.id));
    return plain ? splitRecent(others, lastUsed) : { recent: [], rest: others };
  }, [filtered, versions, similar, lastUsed, plain, lastWorkout]);

  const renderItem = (exercise: Exercise, summary?: string) => (
    <ExerciseItem
      key={exercise.id}
      exercise={exercise}
      mode={mode}
      stats={statsById.get(exercise.id)}
      summary={summary}
      onSelect={onSelectExercise}
    />
  );

  return (
    <div className="flex flex-col">
      {/* Search */}
      <div className="px-5 pt-4 pb-3" style={{ borderBottom: "1px solid var(--gg-border)" }}>
        <div
          className="gg-input gg-look-row flex items-center gap-2.5 rounded-xl px-3.5 py-2.5"
        >
          <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }}>
            <circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>
          </svg>
          <input
            type="text"
            placeholder="Szukaj ćwiczenia..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 border-none outline-none bg-transparent text-[14px]"
            style={{ color: "var(--gg-text)", fontFamily: "'DM Sans', sans-serif" }}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Wyczyść wyszukiwanie"
              onClick={() => setSearchQuery("")}
              className="border-none bg-transparent cursor-pointer text-[12px]"
              style={{ color: "var(--gg-text-muted)" }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="px-5 py-2.5 flex gap-2 flex-wrap" style={{ borderBottom: "1px solid var(--gg-border)" }}>
        <FilterPill active={picked.length > 0} onClick={() => setGroupsOpen(true)} hasPopup>
          {muscleFilterLabel(picked)}
          <svg className="gg-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </FilterPill>
        {mode === "manage" && (
          <FilterPill active={showOnlyMyExercises} pressed={showOnlyMyExercises} onClick={() => setShowOnlyMyExercises((v) => !v)}>
            Moje własne
          </FilterPill>
        )}
        {!given && (
          <FilterPill active={onlyDone} pressed={onlyDone} onClick={() => setOnlyDone((v) => !v)}>
            Wykonywane
          </FilterPill>
        )}
      </div>
      <MusclePickerModal isOpen={groupsOpen} onClose={() => setGroupsOpen(false)} picked={picked} onChange={setPicked} />

      {/* List */}
      <div className="px-5 py-4 pb-28 flex flex-col gap-2.5 max-w-2xl mx-auto w-full">
        {loading ? (
          <div className="flex flex-col items-center gap-2 py-12">
            <div
              className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "var(--gg-a1)", borderTopColor: "transparent" }}
            />
            <p className="text-[13px] font-medium" style={{ color: "var(--gg-text-muted)" }}>Ładowanie ćwiczeń...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="gg-empty text-center py-12 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
            {onlyDone && !searchQuery.trim() && picked.length === 0 && !showOnlyMyExercises
              ? "Nie masz jeszcze wykonanych ćwiczeń."
              : mode === "select" && excludeExerciseIds.length > 0 && !searchQuery.trim() && picked.length === 0
                ? "Wszystkie ćwiczenia zostały już dodane"
                : "Nie znaleziono ćwiczeń"}
          </div>
        ) : (
          <>
            {lastWorkout.length > 0 && <SectionLabel>{lastWorkoutLabel(workouts)}</SectionLabel>}
            {lastWorkout.map(({ exercise, summary }) => renderItem(exercise, summary))}
            {versions.length > 0 && <SectionLabel>Inne wersje</SectionLabel>}
            {versions.map((e) => renderItem(e))}
            {similar.length > 0 && <SectionLabel>Alternatywy</SectionLabel>}
            {similar.map((e) => renderItem(e))}
            {versions.length + similar.length + lastWorkout.length > 0 && recent.length === 0 && rest.length > 0 && <SectionLabel>Pozostałe</SectionLabel>}
            {recent.length > 0 && <SectionLabel>Ostatnio używane</SectionLabel>}
            {recent.map((e) => renderItem(e))}
            {recent.length > 0 && rest.length > 0 && <SectionLabel>Pozostałe</SectionLabel>}
            {rest.map((e) => renderItem(e))}
          </>
        )}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <h2 className="gg-section-label text-label font-bold mt-1" style={{ color: "var(--gg-text-sub)" }}>
      {children}
    </h2>
  );
}

interface FilterPillProps {
  active: boolean;
  pressed?: boolean;
  hasPopup?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function FilterPill({ active, pressed, hasPopup, onClick, children }: FilterPillProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-haspopup={hasPopup ? "dialog" : undefined}
      onClick={onClick}
      className="gg-chip hit-44 py-2 leading-tight px-3.5 rounded-lg text-[13px] font-bold cursor-pointer transition-colors flex items-center gap-1.5"
      style={{
        background: active ? "var(--gg-surface)" : "var(--gg-surface2)",
        color: active ? "var(--gg-a2)" : "var(--gg-text-sub)",
        border: active ? "1px solid var(--gg-a1)" : "1px solid var(--gg-border)",
      }}
    >
      {children}
    </button>
  );
}
