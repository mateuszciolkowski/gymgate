import { showToast } from "@/utils/toast";
import { useState, useCallback, memo } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import type { WorkoutPlan } from "@/types";
import { ExerciseSelectionModal } from "@/features/exercises";
import { mainParts } from "@/features/exercises/musclePick";
import { bodyPartLabel } from "@/utils/muscles";
import { MuscleMapToggle } from "@/components/muscles/MuscleMap";
import { PLAN_FULL, planMuscleLoad } from "@/utils/muscleLoad";
import { Switch, Button, FilterChip, FormField, IconButton, Modal, TextField } from "@/components/ui";
import { AUDIENCE_FILTERS } from "@/utils/planTabs";
import { dayRowName, programVersion, versionBumps } from "@/utils/planDays";
import {
  MAX_PLAN_ALTERNATIVES,
  MAX_PLAN_EXERCISES,
  addAlternative,
  alternativesPayload,
  draftFromPlan,
  linkPlanItemWith,
  movePlanItem,
  normalizePlanItems,
  planLinkChoices,
  planDraftError,
  removeAlternative,
  supersetGroupsPayload,
  unlinkPlanItem,
  type PlanDraft,
  type PlanExerciseItem,
} from "../planDraft";
import { PlanVersionsModal } from "./PlanVersionsModal";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { useFormDirty } from "@/hooks/useFormDirty";
import { supersetLabels } from "@/utils/superset";
import { SupersetFrame } from "@/components/SupersetFrame";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

interface SortableExerciseRowProps {
  item: PlanExerciseItem;
  /** Main body parts of the exercise ("Nogi", "Pośladki"). */
  parts: string[];
  /** Resolved alternatives of the exercise (unknown ids already skipped). */
  alternatives: { id: string; name: string }[];
  onRemove: () => void;
  onAddAlternative: () => void;
  onRemoveAlternative: (exerciseId: string) => void;
  /** "A1", "B2", … when in a superset pair (#341). */
  supersetLabel: string | null;
  /** Drag handle props of the block the row sits in (a pair is dragged as one block, ADR 051). */
  dragProps: DragProps;
  /** Opens the row's "⋯" menu (superset link / unlink). */
  onOpenMenu: () => void;
}

type DragProps = Pick<ReturnType<typeof useSortable>, "attributes" | "listeners">;

/** One sortable block of the plan list: a single exercise or a superset pair (ADR 051), dragged as a whole. */
function SortableBlock({ id, children }: { id: string; children: (dragProps: DragProps) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.4 : 1 };
  return <div ref={setNodeRef} style={style}>{children({ attributes, listeners })}</div>;
}

/** What the form edits, for the unsaved-changes check: order and alternatives of the exercises count. */
function formValues(d: Pick<PlanDraft, "programName" | "name" | "shortName" | "isPublic" | "isGlobal" | "audience" | "items">) {
  return {
    programName: d.programName?.trim() ?? "",
    name: d.name,
    shortName: d.shortName,
    isPublic: d.isPublic,
    isGlobal: d.isGlobal,
    audience: d.audience,
    items: d.items.map((i) => ({ id: i.exerciseId, alternatives: i.alternativeExerciseIds ?? [] })),
    supersets: supersetGroupsPayload(d.items),
  };
}

function SortableExerciseRow({ item, parts, alternatives, onRemove, onAddAlternative, onRemoveAlternative, supersetLabel, dragProps, onOpenMenu }: SortableExerciseRowProps) {
  const { attributes, listeners } = dragProps;

  const style: React.CSSProperties = {
    background: "var(--gg-surface2)",
    border: "1px solid var(--gg-border)",
    borderRadius: 12,
    padding: "12px 14px",
    marginBottom: 8,
    display: "flex",
    alignItems: "center",
    gap: 12,
  };

  return (
    <div style={style}>
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="hit-44 flex items-center justify-center border-none bg-transparent cursor-grab p-0 flex-shrink-0"
        style={{ color: "var(--gg-text-muted)", touchAction: "none" }}
        aria-label="Przeciągnij aby zmienić kolejność"
      >
        <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="5" r="1" fill="currentColor"/>
          <circle cx="9" cy="12" r="1" fill="currentColor"/>
          <circle cx="9" cy="19" r="1" fill="currentColor"/>
          <circle cx="15" cy="5" r="1" fill="currentColor"/>
          <circle cx="15" cy="12" r="1" fill="currentColor"/>
          <circle cx="15" cy="19" r="1" fill="currentColor"/>
        </svg>
      </button>

      {/* Exercise info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <p
            className="font-barlow font-bold text-[15px] truncate m-0 leading-tight min-w-0"
            style={{ color: "var(--gg-text)" }}
          >
            {item.name}
          </p>
          {supersetLabel && (
            <span
              data-testid={`plan-item-superset-${item.exerciseId}`}
              aria-label={`Superseria ${supersetLabel}`}
              className="text-label num-tabular font-bold px-1.5 py-0.5 rounded-lg shrink-0"
              style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", color: "var(--gg-a2)" }}
            >
              {supersetLabel}
            </span>
          )}
        </div>
        {parts.length > 0 && (
          <p className="text-label m-0 mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
            {parts.map(bodyPartLabel).join(", ")}
          </p>
        )}
        {/* Alternatives (#295): swappable in a workout when the machine is taken; one row each, "lub <name>". */}
        {(alternatives.length > 0 || alternatives.length < MAX_PLAN_ALTERNATIVES) && (
          <div className="mt-2 pt-2 flex flex-col gap-1" style={{ borderTop: "1px dashed var(--gg-border)" }}>
            {alternatives.length > 0 && (
              <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
                Alternatywy ({alternatives.length}/{MAX_PLAN_ALTERNATIVES})
              </span>
            )}
            {alternatives.map((alt) => (
              <div
                key={alt.id}
                className="flex items-center gap-2 rounded-lg pl-2.5 pr-1 min-h-8"
                style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}
              >
                <span className="text-label font-bold" style={{ color: "var(--gg-a2)" }}>lub</span>
                <span className="flex-1 min-w-0 truncate text-label font-semibold" style={{ color: "var(--gg-text-sub)" }}>{alt.name}</span>
                <button
                  onClick={() => onRemoveAlternative(alt.id)}
                  className="border-none bg-transparent cursor-pointer px-2 py-1 text-[15px] leading-none"
                  style={{ color: "var(--gg-text-muted)" }}
                  aria-label={`Usuń alternatywę ${alt.name}`}
                >
                  ×
                </button>
              </div>
            ))}
            {alternatives.length < MAX_PLAN_ALTERNATIVES && (
              <button
                onClick={onAddAlternative}
                className="self-start border-none bg-transparent cursor-pointer py-1 px-0 text-label font-bold"
                style={{ color: "var(--gg-a2)" }}
              >
                + Dodaj alternatywę
              </button>
            )}
          </div>
        )}
      </div>

      {/* More options: superset link / unlink (ADR 051) */}
      <IconButton label="Więcej opcji" data-testid={`plan-row-more-${item.exerciseId}`} variant="ghost" size={32} onClick={onOpenMenu} style={{ color: "var(--gg-text-muted)" }}>
        <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2"/>
          <circle cx="12" cy="12" r="2"/>
          <circle cx="19" cy="12" r="2"/>
        </svg>
      </IconButton>

      {/* Remove button */}
      <IconButton label="Usuń ćwiczenie z planu" variant="ghost" size={32} onClick={onRemove} style={{ color: "var(--gg-text-muted)" }}>
        <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </IconButton>
    </div>
  );
}

interface PlanFormScreenProps {
  editingPlan?: WorkoutPlan | null;
  /** Unsaved state to restore (e.g. after returning from "add exercise"); wins over editingPlan. */
  initialDraft?: PlanDraft | null;
  onBack: () => void;
  onSaved: () => void;
  /** Receives the current unsaved form state so the parent can restore it on return. */
  onCreateNewExercise?: (draft: PlanDraft) => void;
  /** Opens a workout listed in the plan versions. */
  onOpenWorkout?: (workoutId: string) => void;
  /** A new day of this plan with days (ADR 070), opened from "Edytuj plan". */
  newDayOf?: { programId: string; programName: string } | null;
}

export const PlanFormScreen = memo(function PlanFormScreen({
  editingPlan,
  initialDraft,
  onBack,
  onSaved,
  onCreateNewExercise,
  onOpenWorkout,
  newDayOf,
}: PlanFormScreenProps) {
  const { createPlan, updatePlan, createPlanVersion, plans, exercises } = useData();
  const { user } = useAuth();
  const isAdmin = !!user?.isAdmin;
  const isEditing = !!editingPlan;
  // A day of a plan with days has no versions of its own: the plan owns them on "Edytuj plan" (ADR 069).
  const ownVersions = isEditing && !editingPlan.programId;
  // The store's copy follows a new version; the prop is the plan as it was when the form opened.
  const version = (editingPlan && plans.find((p) => p.id === editingPlan.id)?.currentVersion) ?? editingPlan?.currentVersion ?? 1;

  const [initial] = useState(() => initialDraft ?? draftFromPlan(editingPlan));
  const [name, setName] = useState(initial.name);
  // A day of a plan with days (ADR 070): a new one of the plan it was opened from, or the day being edited; `name` is the day's name.
  const openedFrom = newDayOf ?? (editingPlan?.programId ? { programId: editingPlan.programId, programName: editingPlan.programName || editingPlan.name } : null);
  // The plan's name comes from the store: "Zapisz i wyjdź" on "Edytuj plan" may have just renamed it.
  const dayOf = openedFrom && { ...openedFrom, programName: plans.find((p) => p.programId === openedFrom.programId)?.programName || openedFrom.programName };
  const isDay = !!dayOf;
  const programName = initial.programName ?? "";
  const [shortName, setShortName] = useState(initial.shortName);
  const [isPublic] = useState(initial.isPublic);
  const [isGlobal, setIsGlobal] = useState(initial.isGlobal);
  const [audience, setAudience] = useState(initial.audience);
  const [items, setItems] = useState<PlanExerciseItem[]>(initial.items);
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  /** The plan exercise whose alternative is being picked; null = picker closed. */
  const [alternativeFor, setAlternativeFor] = useState<string | null>(null);
  /** The exercise whose "⋯" menu is open, and the one a superset partner is being picked for. */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showNewVersion, setShowNewVersion] = useState(false);
  const [saving, setSaving] = useState(false);
  // Compared with the saved plan (or an empty one), not with a draft carried back from "new exercise".
  const [baseline] = useState(() => formValues(draftFromPlan(editingPlan)));
  const { isDirty, markSaved } = useFormDirty(baseline, formValues({ programName, name, shortName, isPublic, isGlobal, audience, items }), () => handleSave());
  const [error, setError] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setItems((prev) =>
      movePlanItem(
        prev,
        prev.findIndex((i) => i.exerciseId === active.id),
        prev.findIndex((i) => i.exerciseId === over.id),
      ),
    );
  }, []);

  const handleAddExercise = useCallback((exerciseId: string) => {
    const exercise = exercises.find((e) => e.id === exerciseId);
    if (!exercise) return;
    setItems((prev) => [
      ...prev,
      { exerciseId: exercise.id, name: exercise.name, muscleGroups: exercise.muscleGroups },
    ]);
    setShowExerciseModal(false);
  }, [exercises]);

  const handleRemove = useCallback((exerciseId: string) => {
    setItems((prev) => normalizePlanItems(prev.filter((i) => i.exerciseId !== exerciseId)));
  }, []);

  const handleAddAlternative = useCallback((alternativeId: string) => {
    if (alternativeFor) setItems((prev) => addAlternative(prev, alternativeFor, alternativeId));
    setAlternativeFor(null);
  }, [alternativeFor]);

  const resolveAlternatives = (item: PlanExerciseItem) =>
    (item.alternativeExerciseIds ?? []).flatMap((id) => {
      const ex = exercises.find((e) => e.id === id);
      return ex ? [{ id, name: ex.name }] : [];
    });

  const ownPlans = plans.filter((p) => p.creatorUserId === (isGlobal ? null : (user?.id ?? "")));
  const fullName = dayOf ? dayRowName(dayOf.programName, name) : name;
  const siblings = dayOf ? ownPlans.filter((p) => p.programId === dayOf.programId && p.id !== editingPlan?.id) : [];
  // A new day goes last in its plan; an edited day keeps its place.
  const dayOrder = editingPlan?.programId ? (editingPlan.dayOrder ?? 0) : siblings.length > 0 ? Math.max(...siblings.map((p) => p.dayOrder ?? 0)) + 1 : 0;

  const validate = (): string | null =>
    (isDay && !name.trim() ? "Podaj nazwę dnia" : null) ??
    (isDay && ownPlans.some((p) => p.id !== editingPlan?.id && p.name === fullName.trim()) ? "Masz już plan o tej nazwie" : null) ??
    planDraftError({ name: fullName, isPublic, isGlobal, items }, (id) => {
      const ex = exercises.find((e) => e.id === id);
      return ex ? (ex.creator?.id ?? ex.creatorUserId) : undefined;
    });

  const handleSave = async (): Promise<boolean> => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return false;
    }

    setSaving(true);
    setError(null);

    try {
      const days = dayOf ? { programId: dayOf.programId, programName: dayOf.programName, dayName: name.trim(), dayOrder } : {};
      const payload = {
        ...days,
        name: fullName.trim(),
        shortName: shortName.trim() || null,
        exerciseIds: items.map((i) => i.exerciseId),
        alternatives: alternativesPayload(items, (id) => exercises.some((e) => e.id === id)),
        supersetGroups: supersetGroupsPayload(items),
        isPublic: isGlobal ? true : isPublic,
        isGlobal: isAdmin ? isGlobal : undefined,
        audience, // "Dla kogo" (ADR 060)
      };

      let saved: { id: string; currentVersion?: number | null };
      if (isEditing && editingPlan) {
        await updatePlan(editingPlan.id, payload);
        saved = editingPlan;
      } else {
        saved = await createPlan(payload);
      }
      // A new day catches up to its plan's version (ADR 069); an edited day is already there (no steps).
      const others = siblings.filter((p) => p.id !== saved.id);
      if (others.length > 0) {
        try {
          for (const bump of versionBumps([saved], programVersion(others))) {
            for (let i = 0; i < bump.times; i++) await createPlanVersion(bump.id);
          }
        } catch {
          // The day is saved: never fail the save (a retry would create it twice); the next plan version aligns it.
          showToast("Dzień zapisany. Wersja wyrówna się przy następnej nowej wersji planu.");
        }
      }

      markSaved();
      onSaved();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Błąd zapisu planu");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const labels = supersetLabels(items);
  // Rows grouped for display: a pair of neighbours is one frame (the items are normalized after every change).
  const segments: number[][] = [];
  for (let i = 0; i < items.length; i++) {
    if (labels[i]?.endsWith("1") && labels[i + 1]?.endsWith("2")) { segments.push([i, i + 1]); i++; }
    else segments.push([i]);
  }
  const existingIds = items.map((i) => i.exerciseId);

  return (
    <>
      <div className="px-5 pt-5 screen-enter">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <IconButton label="Wróć" size={38} onClick={onBack}>
          <ThemedIcon id="chevronLeft" size={18} style={{ color: "var(--gg-text)" }}>
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6"/>
            </svg>
          </ThemedIcon>
        </IconButton>
        <div>
          <p className="text-label font-bold m-0" style={{ color: "var(--gg-text-muted)" }}>
            {dayOf ? dayOf.programName : isEditing ? "Edycja" : "Nowy plan"}
          </p>
          <h1 className="gg-screen-title font-barlow font-black leading-none m-0 mt-0.5" style={{ fontSize: 28, letterSpacing: "-0.02em", color: "var(--gg-text)" }}>
            {dayOf ? (isEditing ? "Edytuj dzień" : "Nowy dzień") : isEditing ? "Edytuj plan" : "Tworzenie planu"}
          </h1>
        </div>
        {ownVersions && (
          <Button variant="ghost" className="ml-auto" onClick={() => setShowHistory(true)}>
            Wersje
          </Button>
        )}
        <Button variant="ghost" className={ownVersions ? "" : "ml-auto"} onClick={onBack}>
          Anuluj
        </Button>
      </div>

      {ownVersions && (
        <div className="mb-4 flex items-center gap-3">
          <span data-testid="plan-form-version" className="font-barlow font-bold text-[15px]" style={{ color: "var(--gg-text)" }}>
            Wersja {version}
          </span>
          <Button variant="secondary" className="ml-auto" onClick={() => setShowNewVersion(true)} disabled={isDirty}>
            Utwórz nową wersję
          </Button>
          {isDirty && (
            <span className="text-label" style={{ color: "var(--gg-text-muted)" }}>Najpierw zapisz zmiany</span>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          className="mb-4 px-4 py-3 rounded-[12px] text-[13px] font-medium"
          style={{ background: "rgba(239,68,68,0.12)", color: "var(--gg-error)", border: "1px solid rgba(239,68,68,0.25)" }}
        >
          {error}
        </div>
      )}

      {/* Name field */}
      <FormField
        label={isDay ? "Nazwa dnia" : "Nazwa planu"}
        hint={isDay ? undefined : "Po niej rozpoznasz plan na liście planów"}
      >
        <TextField
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isDay ? "np. Trening A, Nogi" : "np. Push – klatka, barki i triceps"}
          maxLength={isDay ? 40 : 100}
          aria-label={isDay ? "Nazwa dnia" : "Nazwa planu"}
        />
      </FormField>

      {/* Short name field */}
      <FormField
        label="Skrót"
        optional
        hint="Tak nazwie się trening z tego planu. Bez skrótu: pełna nazwa"
      >
        <TextField
          value={shortName}
          onChange={(e) => setShortName(e.target.value)}
          placeholder="np. Push"
          maxLength={50}
        />
      </FormField>

      <div className="mb-5">
        <p className="block text-[12px] font-bold mb-2 m-0" style={{ color: "var(--gg-text-sub)" }}>Dla kogo</p>
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Dla kogo">
          {AUDIENCE_FILTERS.flatMap(([value, label]) =>
            value === "all" ? [] : [<FilterChip key={value} label={label} isActive={audience === value} onClick={() => setAudience(value)} />],
          )}
        </div>
      </div>

      {/* Admin isGlobal toggle */}
      {isAdmin && (
        <Switch
          checked={isGlobal}
          onChange={setIsGlobal}
          variant="admin"
          badge="ADMIN"
          label="Globalny plan treningowy"
          description="Widoczny dla wszystkich użytkowników w zakładce „Gotowe”"
          className="mb-5"
        />
      )}


      {/* Exercise list */}
      <div className="mb-2">
        <label
          className="block text-[12px] font-bold mb-2"
          style={{ color: "var(--gg-text-sub)" }}
        >
          Ćwiczenia{" "}
          <span style={{ color: "var(--gg-text-muted)", textTransform: "none", fontWeight: 400 }}>
            ({items.length}/{MAX_PLAN_EXERCISES})
          </span>
        </label>

        {items.length > 0 && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={items.map((i) => i.exerciseId)}
              strategy={verticalListSortingStrategy}
            >
              {segments.map((segment) => {
                const first = segment[0]!;
                return (
                  <SortableBlock key={items[first]!.exerciseId} id={items[first]!.exerciseId}>
                    {(dragProps) => {
                      const rows = segment.map((index) => {
                        const item = items[index]!;
                        return (
                          <SortableExerciseRow
                            key={item.exerciseId}
                            item={item}
                            parts={item.muscleGroups.length > 0 ? mainParts(exercises.find((e) => e.id === item.exerciseId) ?? item) : []}
                            alternatives={resolveAlternatives(item)}
                            onRemove={() => handleRemove(item.exerciseId)}
                            onAddAlternative={() => setAlternativeFor(item.exerciseId)}
                            onRemoveAlternative={(id) => setItems((prev) => removeAlternative(prev, item.exerciseId, id))}
                            supersetLabel={labels[index] ?? null}
                            dragProps={dragProps}
                            onOpenMenu={() => setMenuFor(item.exerciseId)}
                          />
                        );
                      });
                      return segment.length === 2 ? (
                        <SupersetFrame label="⇄ SUPERSERIA" testId={`plan-superset-frame-${first}`} onUnlink={() => setItems((prev) => unlinkPlanItem(prev, first))}>
                          {rows}
                        </SupersetFrame>
                      ) : (
                        rows
                      );
                    }}
                  </SortableBlock>
                );
              })}
            </SortableContext>
          </DndContext>
        )}

        {items.length < MAX_PLAN_EXERCISES && (
          <button
            onClick={() => setShowExerciseModal(true)}
            className="w-full flex items-center justify-center gap-2 text-[14px] font-medium rounded-[12px] border-none cursor-pointer"
            style={{
              padding: "13px 0",
              background: "transparent",
              border: "1.5px dashed var(--gg-border-med)",
              color: "var(--gg-text-muted)",
            }}
          >
            <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="4" x2="12" y2="20"/>
              <line x1="4" y1="12" x2="20" y2="12"/>
            </svg>
            Dodaj ćwiczenie
          </button>
        )}
      </div>

      <div className="pt-2">
        <MuscleMapToggle load={planMuscleLoad(items, exercises)} full={PLAN_FULL} hint="Ćwiczenia na partię; poboczna liczy się jako pół." />
      </div>

      {/* Save button */}
      <div className="pb-6">
        <Button
          onClick={handleSave}
          loading={saving}
          disabled={!isDirty}
          loadingText="Zapisywanie..."
          size="lg"
          variant="primary"
          fullWidth
        >
          {isEditing ? "Zapisz zmiany" : isDay ? "Zapisz dzień" : "Zapisz plan"}
        </Button>
      </div>

      </div>

      {showNewVersion && editingPlan && (
        <NewVersionConfirm isOpen onConfirm={() => createPlanVersion(editingPlan.id)} onClose={() => setShowNewVersion(false)} />
      )}
      {showHistory && editingPlan && (
        <PlanVersionsModal planId={editingPlan.id} onClose={() => setShowHistory(false)} onOpenWorkout={onOpenWorkout} />
      )}

      {menuFor && (() => {
        const index = items.findIndex((i) => i.exerciseId === menuFor);
        const item = items[index];
        if (!item) return null;
        const paired = labels[index] !== null;
        const canPair = planLinkChoices(items, index).length > 0;
        return (
          <Modal isOpen onClose={() => setMenuFor(null)} title={item.name} maxWidth="sm">
            <div className="flex flex-col gap-2.5" data-testid="plan-row-menu">
              {paired ? (
                <Button variant="secondary" size="lg" fullWidth data-testid={`plan-row-superset-unlink-${item.exerciseId}`} onClick={() => { setItems((prev) => unlinkPlanItem(prev, index)); setMenuFor(null); }}>
                  Rozłącz superserię
                </Button>
              ) : canPair ? (
                <Button variant="secondary" size="lg" fullWidth data-testid={`plan-row-superset-link-${item.exerciseId}`} onClick={() => { setLinkFor(item.exerciseId); setMenuFor(null); }}>
                  ⇄ Połącz w superserię
                </Button>
              ) : (
                <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-muted)" }}>Dodaj drugie ćwiczenie, żeby połączyć je w superserię.</p>
              )}
              <Button variant="ghost" size="lg" fullWidth onClick={() => setMenuFor(null)}>Anuluj</Button>
            </div>
          </Modal>
        );
      })()}

      {linkFor && (() => {
        const index = items.findIndex((i) => i.exerciseId === linkFor);
        const item = items[index];
        if (!item) return null;
        return (
          <Modal isOpen onClose={() => setLinkFor(null)} title="Superseria" maxWidth="sm">
            <div className="flex flex-col gap-2.5" data-testid="plan-superset-dialog">
              <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Z czym połączyć {item.name}?</p>
              {planLinkChoices(items, index).map((n) => (
                <Button
                  key={items[n]!.exerciseId}
                  variant="secondary"
                  size="lg"
                  fullWidth
                  data-testid={`plan-superset-pick-${items[n]!.exerciseId}`}
                  onClick={() => { setItems((prev) => linkPlanItemWith(prev, index, n, crypto.randomUUID())); setLinkFor(null); }}
                >
                  {items[n]!.name}
                </Button>
              ))}
              <Button variant="ghost" size="lg" fullWidth onClick={() => setLinkFor(null)}>Anuluj</Button>
            </div>
          </Modal>
        );
      })()}

      {alternativeFor && (
        <ExerciseSelectionModal
          onClose={() => setAlternativeFor(null)}
          onSelectExercise={handleAddAlternative}
          familyOf={alternativeFor}
          title={`Alternatywa dla: ${items.find((i) => i.exerciseId === alternativeFor)?.name ?? ""}`}
          existingExerciseIds={[alternativeFor, ...(items.find((i) => i.exerciseId === alternativeFor)?.alternativeExerciseIds ?? [])]}
        />
      )}

      {showExerciseModal && (
        <ExerciseSelectionModal
          onClose={() => setShowExerciseModal(false)}
          onSelectExercise={handleAddExercise}
          existingExerciseIds={existingIds}
          onCreateNewExercise={
            onCreateNewExercise &&
            (() => onCreateNewExercise({ programName, name, shortName, isPublic, isGlobal, audience, items }))
          }
        />
      )}
    </>
  );
});
