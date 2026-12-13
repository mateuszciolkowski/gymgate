import { useState, useMemo, type ReactNode } from "react";
import { useData } from "@/contexts/data";
import type { Exercise } from "@/types";
import type { ExerciseStats } from "@/types";
import { MUSCLE_GROUPS } from "@/constants";
import { useAuth } from "@/contexts/AuthContext";
import { FilterChip, Modal } from "@/components/ui";
import { exerciseMatchesQuery, splitRecent } from "@/utils/exerciseSearch";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { formatNumber } from "@/utils/numberFormat";

interface ExerciseListProps {
  mode: "select" | "manage";
  onSelectExercise?: (exerciseId: string) => void;
  onEditExercise?: (exercise: Exercise) => void;
  onDeleteExercise?: (id: string, name: string) => void;
  excludeExerciseIds?: string[];
}

export function ExerciseList({
  mode,
  onSelectExercise,
  onEditExercise,
  onDeleteExercise,
  excludeExerciseIds = [],
}: ExerciseListProps) {
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState<string | undefined>(undefined);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [showOnlyMyExercises, setShowOnlyMyExercises] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { exercises: allExercises, stats: allStats, isLoading: loading } = useData();
  const { user } = useAuth();

  const exercises = useMemo(() => {
    if (!selectedMuscleGroup) return allExercises;
    return allExercises.filter((ex) => ex.muscleGroups.includes(selectedMuscleGroup));
  }, [allExercises, selectedMuscleGroup]);

  const filtered = useMemo(() => {
    let list = [...exercises];

    if (user) {
      list = list.filter((ex) => {
        const creatorId = ex.creator?.id;
        return creatorId == null || creatorId === "1" || String(creatorId) === String(user.id);
      });
    }

    if (mode === "select" && excludeExerciseIds.length > 0) {
      list = list.filter((ex) => !excludeExerciseIds.includes(ex.id));
    }

    if (searchQuery.trim()) {
      list = list.filter((ex) => exerciseMatchesQuery(ex, searchQuery));
    }

    if (showOnlyMyExercises && user) {
      list = list.filter((ex) => String(ex.creator?.id) === String(user.id));
    }

    list.sort((a, b) => a.name.localeCompare(b.name, "pl"));
    return list;
  }, [exercises, excludeExerciseIds, searchQuery, showOnlyMyExercises, user, mode]);

  const statsById = useMemo(() => new Map(allStats.map((s) => [s.exerciseId, s])), [allStats]);
  // Search results stay one list, best read A-Z.
  const { recent, rest } = useMemo(
    () =>
      searchQuery.trim()
        ? { recent: [], rest: filtered }
        : splitRecent(filtered, new Map(allStats.map((s) => [s.exerciseId, s.lastWorkoutDate]))),
    [filtered, allStats, searchQuery],
  );
  const pickGroup = (group: string | undefined) => {
    setSelectedMuscleGroup(group);
    setGroupsOpen(false);
  };
  const groupLabel = MUSCLE_GROUPS.find((g) => g.value === selectedMuscleGroup)?.label;

  const renderItem = (exercise: Exercise) => (
    <ExerciseItem
      key={exercise.id}
      exercise={exercise}
      mode={mode}
      stats={statsById.get(exercise.id)}
      onSelect={onSelectExercise}
      onEdit={onEditExercise}
      onDelete={onDeleteExercise}
    />
  );

  return (
    <div className="flex flex-col">
      {/* Search */}
      <div className="px-5 pt-4 pb-3" style={{ borderBottom: "1px solid var(--gg-border)" }}>
        <div
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5"
          style={{
            background: "var(--gg-surface2)",
            border: "1px solid var(--gg-border)",
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }}>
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
        <FilterPill active={!!selectedMuscleGroup} onClick={() => setGroupsOpen(true)} hasPopup>
          {groupLabel ? `Partia: ${groupLabel}` : "Partia"}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </FilterPill>
        {mode === "manage" && (
          <FilterPill active={showOnlyMyExercises} pressed={showOnlyMyExercises} onClick={() => setShowOnlyMyExercises((v) => !v)}>
            Moje własne
          </FilterPill>
        )}
      </div>
      <Modal isOpen={groupsOpen} onClose={() => setGroupsOpen(false)} title="Partia">
        <div className="flex flex-wrap gap-2.5 overflow-y-auto" style={{ maxHeight: "calc(100dvh - 160px)" }}>
          <FilterChip label="Wszystkie" isActive={!selectedMuscleGroup} onClick={() => pickGroup(undefined)} />
          {MUSCLE_GROUPS.map((g) => (
            <FilterChip key={g.value} label={g.label} isActive={selectedMuscleGroup === g.value} onClick={() => pickGroup(g.value)} />
          ))}
        </div>
      </Modal>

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
          <div className="text-center py-12 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
            {mode === "select" && excludeExerciseIds.length > 0 && !searchQuery.trim() && !selectedMuscleGroup
              ? "Wszystkie ćwiczenia zostały już dodane"
              : "Nie znaleziono ćwiczeń"}
          </div>
        ) : (
          <>
            {recent.length > 0 && <SectionLabel>Ostatnio używane</SectionLabel>}
            {recent.map(renderItem)}
            {recent.length > 0 && rest.length > 0 && <SectionLabel>Pozostałe</SectionLabel>}
            {rest.map(renderItem)}
          </>
        )}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <h2 className="text-[11px] font-bold uppercase tracking-wider mt-1" style={{ color: "var(--gg-text-sub)" }}>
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
      className="hit-44 py-2 leading-tight px-3.5 rounded-lg text-[13px] font-bold cursor-pointer transition-colors flex items-center gap-1.5"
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

interface ExerciseItemProps {
  exercise: Exercise;
  mode: "select" | "manage";
  stats?: ExerciseStats;
  onSelect?: (exerciseId: string) => void;
  onEdit?: (exercise: Exercise) => void;
  onDelete?: (id: string, name: string) => void;
}

function ExerciseItem({ exercise, mode, stats, onSelect, onEdit, onDelete }: ExerciseItemProps) {
  const { user } = useAuth();
  const creatorId = exercise.creator?.id ?? exercise.creatorUserId;
  const canEdit = !!user && (user.isAdmin || (creatorId != null && creatorId === user.id));

  return (
    <div
      onClick={mode === "select" ? () => onSelect?.(exercise.id) : undefined}
      className="rounded-2xl transition-all duration-150 p-4"
      style={{
        background: "var(--gg-surface)",
        border: "1px solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
        cursor: mode === "select" ? "pointer" : "default",
      }}
    >
      <div className="flex justify-between items-start mb-2">
        <h3
          className="font-barlow font-bold text-[15px] flex-1 leading-snug"
          style={{ color: "var(--gg-text)" }}
        >
          {creatorId != null && creatorId !== "1" && (
            <svg
              width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="var(--gg-a2)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
              style={{ display: "inline", marginRight: 6, marginBottom: 2, verticalAlign: "middle" }}
            >
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
          )}
          {exercise.name}
        </h3>
        <div className="flex gap-1.5 shrink-0 ml-2">
          <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} />
          {mode === "select" ? (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
              style={{ background: "var(--gg-btn-bg)" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </div>
          ) : canEdit && (
            <>
              <button
                onClick={() => onEdit?.(exercise)}
                className="hit-44 w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center transition-colors"
                style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)", minHeight: 32 }}
                title="Edytuj"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4z"/>
                </svg>
              </button>
              <button
                onClick={() => onDelete?.(exercise.id, exercise.name)}
                className="hit-44 w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center transition-colors"
                style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)", minHeight: 32 }}
                title="Usuń"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Muscle tags */}
      <div className="flex gap-1.5 flex-wrap mb-2">
        {exercise.muscleGroups.map((mg) => {
          const group = MUSCLE_GROUPS.find((g) => g.value === mg);
          return (
            <span
              key={mg}
              className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-lg"
              style={{ color: "var(--gg-tag-text)", background: "var(--gg-tag-bg)" }}
            >
              {group?.label || mg}
            </span>
          );
        })}
      </div>

      {exercise.description && (
        <p className="text-[12px] mb-2 line-clamp-2 leading-relaxed" style={{ color: "var(--gg-text-muted)" }}>
          {exercise.description}
        </p>
      )}

      {stats && (
        <div
          className="flex items-center gap-3 rounded-xl px-3 py-2 mt-2 num-tabular text-[12px]"
          style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
        >
          <span style={{ color: "var(--gg-text-muted)" }}>
            Ostatnio: <strong style={{ color: "var(--gg-text)" }}>{formatNumber(stats.lastWeight)} kg × {stats.lastReps}</strong>
          </span>
          <div className="w-[1px] h-3" style={{ background: "var(--gg-border)" }} />
          <span style={{ color: "var(--gg-text-muted)" }}>
            Rekord: <strong style={{ color: "var(--gg-a2)" }}>{formatNumber(stats.maxWeight)} kg × {stats.maxWeightReps}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
