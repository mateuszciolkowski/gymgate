import { showToast } from "@/utils/toast";
import { useState, memo } from "react";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import type { WorkoutPlan } from "@/types";
import { MuscleMapToggle } from "@/components/muscles/MuscleMap";
import { PLAN_FULL, planMuscleLoad } from "@/utils/muscleLoad";
import { Switch, Button, FilterChip, FormField, IconButton, TextField } from "@/components/ui";
import { AUDIENCE_FILTERS } from "@/utils/planTabs";
import { dayRowName, programVersion, versionBumps } from "@/utils/planDays";
import {
  alternativesPayload,
  draftFromPlan,
  planDraftError,
  supersetGroupsPayload,
  type PlanDraft,
  type PlanExerciseItem,
} from "../planDraft";
import { PlanItemsEditor } from "./PlanItemsEditor";
import { PlanVersionsModal } from "./PlanVersionsModal";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { useFormDirty } from "@/hooks/useFormDirty";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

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
  const [showHistory, setShowHistory] = useState(false);
  const [showNewVersion, setShowNewVersion] = useState(false);
  const [saving, setSaving] = useState(false);
  // Compared with the saved plan (or an empty one), not with a draft carried back from "new exercise".
  const [baseline] = useState(() => formValues(draftFromPlan(editingPlan)));
  const { isDirty, markSaved } = useFormDirty(baseline, formValues({ programName, name, shortName, isPublic, isGlobal, audience, items }), () => handleSave());
  const [error, setError] = useState<string | null>(null);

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
        {/* Next to "Wersje" there is no room for it on a phone; the back arrow does the same. */}
        {!ownVersions && (
          <Button variant="ghost" className="ml-auto" onClick={onBack}>
            Anuluj
          </Button>
        )}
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


      <PlanItemsEditor
        items={items}
        onChange={setItems}
        exercises={exercises}
        onCreateNewExercise={onCreateNewExercise && (() => onCreateNewExercise({ programName, name, shortName, isPublic, isGlobal, audience, items }))}
      />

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

    </>
  );
});
