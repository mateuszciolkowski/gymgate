import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DndContext, DragOverlay, closestCenter, KeyboardSensor, PointerSensor, useDroppable, useSensor, useSensors, type DragEndEvent, type DragMoveEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import { Button, ConfirmModal, FilterChip, FormField, IconButton, Modal, Switch, TextField } from "@/components/ui";
import { ExerciseList, AddExerciseScreen } from "@/features/exercises";
import { RepRangeModal } from "@/features/menu/components/RepRangeModal";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useFormDirty } from "@/hooks/useFormDirty";
import { isFormDirty } from "@/utils/formDirty";
import type { WorkoutPlan } from "@/types";
import { exerciseResult } from "@/utils/exerciseResult";
import { shownTimes, timedResult, timedStats } from "@/utils/timedSets";
import { dayOrderChanges, dayRowName, groupPlanDays, newProgramError, programRename, programVersion, versionBumps } from "@/utils/planDays";
import { AUDIENCE_FILTERS, planTabs } from "@/utils/planTabs";
import { fmtDuration } from "@/utils/formatDuration";
import { daySeconds, userPace } from "@/utils/planTime";
import { lateCompound, plannedSets, planVolume } from "@/utils/planVolume";
import { exerciseRepRange, exerciseTargetSets, suggestsFor, usualRepsById } from "@/utils/progression";
import { loadProgressionSettings, saveExerciseRange, saveExerciseSets, saveExerciseSuggests } from "@/utils/progressionStore";
import { showRetryToast, showToast } from "@/utils/toast";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { EMPTY_PLAN_DRAFT, MAX_PLAN_EXERCISES, appendExercise, draftFromPlan, dropIndex, dropPlanItem, formValues, planDraftError, planPayload, type PlanDraft } from "../planDraft";
import { PLAN_DROP_ID, draggedFromLibrary, planCollisions } from "../libraryDrag";
import { PlanChangedError } from "@/utils/planChanged";
import { PlanChangedModal } from "./PlanChangedModal";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { SortableDay } from "./PlanEditScreen";
import { PlanItemsEditor } from "./PlanItemsEditor";
import { SetsButton } from "./SetsButton";
import { PlanVersionsModal } from "./PlanVersionsModal";
import { PlanVolumePanel } from "./PlanVolumePanel";
import { DayHistoryModal, ProgramVersionsModal } from "./ProgramVersionsModal";

interface PlanWorkspaceProps {
  /** A new plan for everybody (ADR 132). */
  asReady?: boolean;
  /** A plan with days, or a one-day plan. */
  target: { programId: string } | { planId: string };
  /** A new plan still without days (ADR 070): its name; nothing is saved until "Zapisz". */
  draftName?: string | null;
  onBack: () => void;
  /** The new plan became a real one. */
  onCreated?: () => void;
  onOpenWorkout?: (workoutId: string) => void;
}

/** One day on the screen: a saved plan with its unsaved changes, or a day added here (`plan` null). */
interface Day {
  key: string;
  plan: WorkoutPlan | null;
  draft: PlanDraft;
}

const setsText = (n: number) => `${n} ${n === 1 ? "seria" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "serie" : "serii"}`;
const load = (sets: number, seconds: number) => (sets === 0 ? "bez ćwiczeń" : `${setsText(sets)} · ok. ${fmtDuration(seconds)}`);
const newDay = (name: string): { key: string; draft: PlanDraft } => ({ key: `new-${crypto.randomUUID()}`, draft: { ...EMPTY_PLAN_DRAFT, name } });

/** The part of the screen that takes an exercise from the library. */
function DropArea({ children }: { children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id: PLAN_DROP_ID });
  return <div ref={setNodeRef} data-testid="workspace-items">{children}</div>;
}
/** The library stays where it is while an exercise is held near its edge. */
const SCROLL_WHILE_HELD = { canScroll: (el: Element) => el.getAttribute("data-testid") !== "plan-library" };

/**
 * The computer planner (ADR 095): the days and what they add up to, the exercises of one day, and the library beside them.
 * Changes of every day wait for one "Zapisz zmiany"; order, "Dodatkowy" and deleting a day are saved at once, as on the phone.
 */
export function PlanWorkspace({ target, draftName, asReady = false, onBack, onCreated, onOpenWorkout }: PlanWorkspaceProps) {
  const { plans, exercises, stats, workouts, createPlan, updatePlan, deletePlan, createPlanVersion, createExercise } = useData();
  const { user, saveExerciseTimed } = useAuth();
  const isAdmin = !!user?.isAdmin;
  const unit = useStatsUnit();
  const programId = "programId" in target ? target.programId : null;

  // An admin's edit of a ready plan (ADR 132).
  const readyDay = programId ? plans.find((p) => p.programId === programId && p.creatorUserId === null) : undefined;
  const ready = asReady || !!readyDay;
  const freshDay = (dayName: string) => {
    const day = newDay(dayName);
    return ready ? { ...day, draft: { ...day.draft, isGlobal: true, audience: readyDay?.audience ?? "UNISEX" } } : day;
  };
  const own = planTabs(plans, user?.id ?? "")[ready ? "builtin" : "mine"];
  const savedDays = programId
    ? (groupPlanDays(own.filter((p) => p.programId === programId))[0]?.days ?? [])
    : plans.filter((p) => "planId" in target && p.id === target.planId);
  const isNew = savedDays.length === 0 && !!programId && draftName != null;
  const savedName = programId ? (savedDays[0]?.programName ?? draftName ?? "") : (savedDays[0]?.name ?? "");

  const [name, setName] = useState(savedName);
  /** Unsaved changes of saved days, by plan id. */
  const [edits, setEdits] = useState<Record<string, PlanDraft>>({});
  /** Each edited day as it was when its edit started (ADR 182). */
  const bases = useRef<Record<string, WorkoutPlan>>({});
  const [changedTo, setChangedTo] = useState<WorkoutPlan | null>(null);
  /** Days added here; a new plan opens with one, so its first exercise is one click away. */
  const [added, setAdded] = useState(() => (isNew ? [freshDay("Dzień 1")] : []));
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [muscles, setMuscles] = useState<string[]>([]);
  const [settings, setSettings] = useState(loadProgressionSettings);
  const [rangeFor, setRangeFor] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [historyOf, setHistoryOf] = useState<WorkoutPlan | null>(null);
  const [planMenu, setPlanMenu] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versionTarget, setVersionTarget] = useState<number | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [orderShown, setOrderShown] = useState<string[] | null>(null);
  /** An exercise held over the screen, and where in the day it would go (null = outside the plan). */
  const [held, setHeld] = useState<{ id: string; at: number | null } | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  useBackLayer(creating, () => setCreating(false), "inner");

  const removePlan = (planId: string) => {
    deletePlan(planId).catch(() => showRetryToast("Nie udało się usunąć dnia", () => removePlan(planId)));
  };
  const { pending, request, undo } = useUndoableSetDelete(removePlan);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Every day is gone (deleted here or elsewhere): nothing left to edit.
  const gone = savedDays.length === 0 && added.length === 0 && !isNew;
  const shownPlans = (orderShown ? orderShown.flatMap((id) => savedDays.find((d) => d.id === id) ?? []) : savedDays).filter((d) => d.id !== pending?.itemId);
  const days: Day[] = [
    ...shownPlans.map((plan) => ({ key: plan.id, plan, draft: edits[plan.id] ?? draftFromPlan(plan) })),
    ...added.map((d) => ({ ...d, plan: null })),
  ];
  const current = days.find((d) => d.key === picked) ?? days[0] ?? null;

  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const statsById = useMemo(() => new Map(stats.map((s) => [s.exerciseId, s])), [stats]);
  const usual = useMemo(() => usualRepsById(workouts), [workouts]);
  const times = useMemo(() => timedStats(workouts), [workouts]);
  const pace = useMemo(() => userPace(workouts, byId), [workouts, byId]);
  const exercisesOf = (d: PlanDraft) => d.items.map((i) => byId.get(i.exerciseId) ?? { id: i.exerciseId, muscleGroups: i.muscleGroups, name: i.name });
  const setsOf = (d: PlanDraft) => plannedSets(exercisesOf(d), settings);
  const timeOf = (d: PlanDraft) => daySeconds(exercisesOf(d).map((exercise, i) => ({ exercise, supersetGroup: d.items[i]!.supersetGroup })), settings, pace);
  // An extra day is outside the rotation (ADR 070), so it is not part of "the whole plan once".
  const volume = planVolume(days.filter((d) => !d.plan?.dayOptional).map((d) => exercisesOf(d.draft)), settings);

  const isEdited = (d: Day) => !!d.plan && !!edits[d.plan.id] && isFormDirty(formValues(draftFromPlan(d.plan)), formValues(d.draft));
  const renamed = !!programId && name.trim() !== savedName;
  // The empty day a new plan opens with is not the user's work yet.
  const dirty = !gone && (days.some(isEdited) || renamed || (isNew ? added.length > 1 || added.some((d) => d.draft.items.length > 0) : added.length > 0));
  useFormDirty(false, dirty, () => save());
  // After the line above, so leaving no longer asks about changes of a plan that is gone.
  useEffect(() => {
    if (gone) onBack();
  }, [gone, onBack]);


  const change = (key: string, update: (d: PlanDraft) => PlanDraft) => {
    setError(null);
    const plan = savedDays.find((p) => p.id === key);
    if (plan && !edits[key]) bases.current[key] = plan;
    if (plan) setEdits((all) => ({ ...all, [key]: update(all[key] ?? draftFromPlan(plan)) }));
    else setAdded((all) => all.map((d) => (d.key === key ? { ...d, draft: update(d.draft) } : d)));
  };

  const dropEdits = (id: string) => setEdits((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));

  const fail = (message: string, key?: string): false => {
    if (key) setPicked(key);
    setError(message);
    return false;
  };

  const creatorOf = (id: string) => {
    const ex = byId.get(id);
    return ex ? (ex.creator?.id ?? ex.creatorUserId) : undefined;
  };

  const save = async (): Promise<boolean> => {
    const planName = name.trim();
    const changed = days.filter((d) => !d.plan || isEdited(d));
    if (programId) {
      const nameError = isNew ? newProgramError(name, own) : renamed ? programRename(savedDays, name, own.map((p) => p.name)).error : null;
      if (nameError) {
        nameRef.current?.focus();
        return fail(nameError);
      }
    }
    const titleOf = (d: Day) => (programId ? dayRowName(planName, d.draft.name) : d.draft.name.trim());
    const others = own.filter((p) => !savedDays.some((d) => d.id === p.id)).map((p) => p.name);
    for (const d of changed) {
      if (programId && !d.draft.name.trim()) return fail("Podaj nazwę dnia", d.key);
      const full = titleOf(d);
      if (days.some((o) => o.key !== d.key && titleOf(o) === full)) return fail("Dwa dni mają tę samą nazwę", d.key);
      if (others.includes(full)) return fail("Masz już plan o tej nazwie", d.key);
      const problem = planDraftError({ ...d.draft, name: full }, creatorOf);
      if (problem) return fail(programId ? `${d.draft.name.trim()}: ${problem}` : problem, d.key);
    }

    setSaving(true);
    setError(null);
    const known = (id: string) => byId.has(id);
    const version = programVersion(savedDays);
    try {
      for (const d of days) {
        const { plan } = d;
        if (!plan) continue;
        if (isEdited(d)) {
          const day = programId ? { programId, programName: planName, dayName: d.draft.name.trim() } : {};
          await updatePlan(plan.id, { ...day, ...planPayload(d.draft, titleOf(d), isAdmin, known) }, bases.current[plan.id]);
          dropEdits(plan.id);
        } else if (renamed && programId) {
          await updatePlan(plan.id, { name: titleOf(d), programName: planName });
        }
      }
      let order = Math.max(-1, ...savedDays.map((d) => d.dayOrder ?? 0));
      let behind = false;
      for (const d of days) {
        if (d.plan || !programId) continue;
        const plan = await createPlan({ programId, programName: planName, dayName: d.draft.name.trim(), dayOrder: ++order, ...planPayload(d.draft, titleOf(d), isAdmin, known) });
        // Out of the list at once: a retry after a later failure must not create it twice.
        setAdded((all) => all.filter((a) => a.key !== d.key));
        setPicked((p) => (p === d.key || (p === null && current?.key === d.key) ? plan.id : p));
        onCreated?.();
        // A new day catches up to its plan's version (ADR 069).
        try {
          for (const bump of versionBumps([plan], version)) for (let i = 0; i < bump.times; i++) await createPlanVersion(bump.id);
        } catch {
          behind = true;
        }
      }
      showToast(behind ? "Zapisano. Wersja nowego dnia wyrówna się przy następnej nowej wersji planu." : "Zapisano plan");
      return true;
    } catch (e) {
      if (e instanceof PlanChangedError) {
        setPicked(e.plan.id);
        setChangedTo(e.plan);
        return false;
      }
      return fail(e instanceof Error ? e.message : "Nie udało się zapisać planu");
    } finally {
      setSaving(false);
    }
  };

  const addDay = (draft?: PlanDraft) => {
    const names = new Set(days.map((d) => d.draft.name.trim()));
    let n = draft ? 2 : days.length + 1;
    const base = draft ? draft.name.trim().slice(0, 36) : "Dzień";
    while (names.has(`${base} ${n}`)) n++;
    const day = freshDay(`${base} ${n}`);
    if (draft) day.draft = { ...draft, name: day.draft.name };
    setAdded((all) => [...all, day]);
    setPicked(day.key);
  };

  const removeDay = (d: Day) => {
    if (!d.plan) return setAdded((all) => all.filter((a) => a.key !== d.key));
    if (!navigator.onLine) return showToast("Usuwanie planu wymaga internetu.");
    dropEdits(d.key);
    request(d.key, null);
  };

  const saveOrder = function run(ids: string[]) {
    setOrderShown(ids);
    Promise.all(dayOrderChanges(savedDays, ids).map((c) => updatePlan(c.id, { dayOrder: c.dayOrder })))
      .catch(() => showRetryToast("Nie udało się zmienić kolejności dni", () => run(ids)))
      .finally(() => setOrderShown(null));
  };

  const toggleOptional = function run(plan: WorkoutPlan) {
    updatePlan(plan.id, { dayOptional: !plan.dayOptional }).catch(() => showRetryToast("Nie udało się zmienić dnia", () => run(plan)));
  };

  const createVersion = async () => {
    if (versionTarget === null) return;
    for (const bump of versionBumps(savedDays, versionTarget)) for (let i = 0; i < bump.times; i++) await createPlanVersion(bump.id);
    showToast(`Utworzono wersję ${versionTarget}`);
  };

  const deleteAll = function run() {
    setDeleteOpen(false);
    if (!navigator.onLine) return showToast("Usuwanie planu wymaga internetu.");
    setEdits({});
    setAdded([]);
    setName(savedName);
    Promise.all(savedDays.map((d) => deletePlan(d.id))).catch(() => showRetryToast("Nie udało się usunąć planu", run));
  };

  if (gone || !current) {
    // The last day was removed from a new plan: one is needed to go on.
    return gone ? null : <div className="p-8"><Button variant="secondary" onClick={() => addDay()}>+ Dodaj dzień</Button></div>;
  }

  if (creating) {
    return (
      <AddExerciseScreen
        isAdmin={isAdmin}
        forAll={ready}
        onBack={() => setCreating(false)}
        onAddExercise={async (data) => {
          const exercise = await createExercise(data);
          change(current.key, (d) => appendExercise(d, exercise));
          setCreating(false);
        }}
      />
    );
  }

  const version = programVersion(savedDays);
  const allSets = days.reduce((n, d) => n + setsOf(d.draft), 0);
  const currentSets = setsOf(current.draft);
  const late = lateCompound(exercisesOf(current.draft));
  const elsewhere = (id: string) => days.filter((d) => d.key !== current.key && d.draft.items.some((i) => i.exerciseId === id)).map((d) => d.draft.name);
  const lastResult = (id: string) => {
    const s = statsById.get(id);
    const t = shownTimes(times.get(id), byId.get(id)?.timed, !!s?.lastReps);
    return t ? `ost. ${timedResult(t, unit).last}` : s?.lastReps ? `ost. ${exerciseResult(s, unit).last}` : undefined;
  };
  const menuDay = days.find((d) => d.key === menuFor);
  const rangeExercise = rangeFor ? byId.get(rangeFor) : undefined;
  const nameOf = (e: { id: string }) => byId.get(e.id)?.name ?? "";

  const onHeld = ({ active, over, collisions }: DragMoveEvent) => {
    const id = draggedFromLibrary(active);
    if (!id) return;
    const at = over ? dropIndex(current.draft.items, String(over.id), !!collisions?.[0]?.data?.after) : null;
    setHeld((now) => (now?.id === id && now.at === at ? now : { id, at }));
  };
  const onDropped = ({ active, over }: DragEndEvent) => {
    const ex = byId.get(draggedFromLibrary(active) ?? "");
    const at = held?.at ?? null;
    setHeld(null);
    if (ex) {
      if (at !== null) change(current.key, (d) => appendExercise(d, ex, at));
    } else if (over && active.id !== over.id) change(current.key, (d) => ({ ...d, items: dropPlanItem(d.items, String(active.id), String(over.id)) }));
  };

  const dayRow = (d: Day, handle: ReactNode) => {
    const on = d.key === current.key;
    const sets = setsOf(d.draft);
    return (
      <div className="flex items-center gap-1.5 rounded-xl px-2" style={{ background: on ? "var(--gg-surface2)" : undefined }} data-testid={`workspace-day-${d.key}`}>
        {handle}
        <button type="button" aria-current={on ? "true" : undefined} onClick={() => setPicked(d.key)} className="flex-1 min-w-0 py-2.5 px-1 text-left border-none bg-transparent cursor-pointer">
          <span className="block truncate font-barlow font-bold text-[15px] leading-5" style={{ color: on ? "var(--gg-a2)" : "var(--gg-text)" }}>{d.draft.name.trim() || "Bez nazwy"}</span>
          <span className="block text-[13px] leading-[18px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>
            {load(sets, timeOf(d.draft))}
            {d.plan?.dayOptional && " · dodatkowy"}
          </span>
        </button>
        {(!d.plan || isEdited(d)) && <span title="Niezapisane zmiany" className="w-2 h-2 rounded-full shrink-0" style={{ background: "var(--gg-active-border)" }}><span className="sr-only">Niezapisane zmiany</span></span>}
        <IconButton label={`Opcje dnia ${d.draft.name}`} variant="ghost" size={32} onClick={() => setMenuFor(d.key)} style={{ color: "var(--gg-text-muted)" }}>
          <Dots />
        </IconButton>
      </div>
    );
  };

  return (
    <div className="px-5 min-[1200px]:px-6 pb-6 screen-enter max-w-[1560px] mx-auto">
      <div className="sticky top-0 z-20 py-4" style={{ background: "var(--gg-bg)" }}>
      <div className="flex items-center gap-3">
        <IconButton label="Wróć" size={40} onClick={onBack} style={{ color: "var(--gg-text)" }}>
          <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        </IconButton>
        <div className="flex-1 min-w-0">
          <h1 className="gg-screen-title m-0 font-barlow font-extrabold text-[26px] leading-tight tracking-tight truncate" style={{ color: "var(--gg-text)" }}>
            {(programId ? name : current.draft.name).trim() || "Plan bez nazwy"}
          </h1>
          <p className="m-0 text-[13px] num-tabular" style={{ color: "var(--gg-text-muted)" }} data-testid="workspace-summary">
            {[programId && `${days.length} ${days.length === 1 ? "dzień" : "dni"}`, setsText(allSets), !isNew && `Wersja ${version}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        {!isNew && (
          <IconButton label="Opcje planu" size={40} onClick={() => setPlanMenu(true)} aria-haspopup="dialog" style={{ color: "var(--gg-text-sub)" }}><Dots /></IconButton>
        )}
        <Button data-tour="save" onClick={() => void save()} loading={saving} loadingText="Zapisywanie…" disabled={!dirty}>{isNew ? "Zapisz plan" : "Zapisz zmiany"}</Button>
      </div>
      {/* Here, not above the columns: "Zapisz" is pressed from anywhere in a long plan. */}
      {error && (
        <p role="alert" className="m-0 mt-3 px-4 py-3 rounded-[12px] text-[14px] font-medium" style={{ background: "color-mix(in srgb, var(--gg-error) 12%, transparent)", color: "var(--gg-error)", border: "1px solid color-mix(in srgb, var(--gg-error) 30%, transparent)" }}>
          {error}
        </p>
      )}
      </div>

      <DndContext sensors={sensors} collisionDetection={planCollisions} autoScroll={SCROLL_WHILE_HELD} onDragStart={(e) => onHeld({ ...e, over: null, collisions: null, delta: { x: 0, y: 0 } })} onDragMove={onHeld} onDragEnd={onDropped} onDragCancel={() => setHeld(null)}>
      <div className="flex flex-col gap-5 wide:grid wide:items-start wide:grid-cols-[minmax(0,1fr)_320px] min-[1200px]:!grid-cols-[272px_minmax(0,1fr)_304px] min-[1700px]:!grid-cols-[300px_minmax(0,1fr)_400px]">
        {/* Under 1200 px the sets per part move below the exercises. */}
        <div className="contents min-[1200px]:flex min-[1200px]:flex-col min-[1200px]:gap-4 min-w-0">
          {programId && (
            <div className="order-1 wide:col-start-1">
              <FormField label="Nazwa planu">
                <TextField ref={nameRef} value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setError(null); }} />
              </FormField>
              <nav aria-label="Dni planu" className="gg-card gg-look-card p-1.5">
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={({ active, over }: DragEndEvent) => {
                    const ids = shownPlans.map((d) => d.id);
                    const [from, to] = [ids.indexOf(String(active.id)), over ? ids.indexOf(String(over.id)) : -1];
                    if (from >= 0 && to >= 0 && from !== to) saveOrder(arrayMove(ids, from, to));
                  }}
                >
                  <SortableContext items={shownPlans.map((d) => d.id)} strategy={verticalListSortingStrategy}>
                    {days.map((d) => (d.plan ? <SortableDay key={d.key} id={d.key}>{(handle) => dayRow(d, handle)}</SortableDay> : <div key={d.key}>{dayRow(d, null)}</div>))}
                  </SortableContext>
                </DndContext>
                <Button variant="ghost" fullWidth data-tour="another" onClick={() => addDay()}>+ Dodaj dzień</Button>
              </nav>
            </div>
          )}
          <div className="order-3 wide:col-start-1">
            <PlanVolumePanel rows={volume} picked={muscles} onPick={setMuscles} />
          </div>
        </div>

        <div className="order-2 min-w-0 wide:col-start-1 min-[1200px]:!col-start-2 min-[1200px]:row-start-1">
          <FormField label={programId ? "Nazwa dnia" : "Nazwa planu"}>
            <TextField value={current.draft.name} maxLength={programId ? 40 : 100} onChange={(e) => change(current.key, (d) => ({ ...d, name: e.target.value }))} />
          </FormField>
          <DropArea>
            <PlanItemsEditor
              key={current.key}
              items={current.draft.items}
              onChange={(update) => change(current.key, (d) => ({ ...d, items: update(d.items) }))}
              exercises={exercises}
              onCreateNewExercise={() => setCreating(true)}
              libraryHint="Kliknij ćwiczenie po prawej albo przeciągnij je tutaj"
              drop={{ at: held?.at ?? null }}
              rowExtra={(id) => {
                const ex = byId.get(id);
                if (!ex) return {};
                const range = exerciseRepRange(ex, settings, usual.get(id));
                const text = `${exerciseTargetSets(id, settings).sets} × ${ex.timed ? "czas" : `${range.repMin}-${range.repMax}`}`;
                return {
                  note: lastResult(id),
                  action: (
                    <SetsButton text={text} timed={ex.timed} onClick={() => setRangeFor(id)} />
                  ),
                };
              }}
            />
          </DropArea>
          {current.draft.items.length > 0 && (
            <p className="m-0 mt-3 text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>{load(currentSets, timeOf(current.draft))}</p>
          )}
          {late && (
            <p data-testid="workspace-order-hint" className="m-0 mt-1.5 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
              Zależy Ci na sile w „{nameOf(late.compound)}”? Przesuń je przed „{nameOf(late.after)}”.
            </p>
          )}
          <div className="mt-6">
            <p className="block text-[12px] font-bold mb-2 m-0" style={{ color: "var(--gg-text-sub)" }}>Dla kogo</p>
            <div className="flex gap-2 flex-wrap" role="group" aria-label="Dla kogo">
              {AUDIENCE_FILTERS.flatMap(([value, label]) =>
                value === "all" ? [] : [<FilterChip key={value} quiet label={label} isActive={current.draft.audience === value} onClick={() => change(current.key, (d) => ({ ...d, audience: value }))} />],
              )}
            </div>
          </div>
          {isAdmin && !ready && (
            <Switch
              checked={current.draft.isGlobal}
              onChange={(on) => change(current.key, (d) => ({ ...d, isGlobal: on }))}
              variant="admin"
              badge="ADMIN"
              label="Globalny plan treningowy"
              description="Widoczny dla wszystkich użytkowników w zakładce „Gotowe”"
              className="mt-5"
            />
          )}
        </div>

        <aside data-tour="pick" aria-label="Biblioteka ćwiczeń" className="gg-card gg-look-card hidden wide:flex flex-col overflow-hidden sticky top-[76px] wide:col-start-2 wide:row-start-1 wide:row-span-3 min-[1200px]:!col-start-3 min-[1200px]:!row-span-1" style={{ height: "calc(100dvh - 92px)" }}>
          <div className="px-5 pt-4 flex items-center justify-between gap-3">
            <h2 className="m-0 font-barlow font-bold text-[16px]" style={{ color: "var(--gg-text)" }}>Biblioteka ćwiczeń</h2>
            <Button variant="ghost" size="sm" className="whitespace-nowrap -mr-4" onClick={() => setCreating(true)}>+ Nowe ćwiczenie</Button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain gg-scroll" data-testid="plan-library">
            {current.draft.items.length >= MAX_PLAN_EXERCISES ? (
              <p className="p-5 m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Dzień ma już {MAX_PLAN_EXERCISES} ćwiczeń, więcej się nie zmieści.</p>
            ) : (
              <ExerciseList
                mode="select"
                excludeExerciseIds={current.draft.items.map((i) => i.exerciseId)}
                onSelectExercise={(id) => {
                  const ex = byId.get(id);
                  if (ex) change(current.key, (d) => appendExercise(d, ex));
                }}
                library={{
                  muscles,
                  onMuscles: setMuscles,
                  note: (id) => {
                    const inPlan = elsewhere(id);
                    return inPlan.length > 0 ? `W planie: ${inPlan.join(", ")}` : lastResult(id);
                  },
                }}
              />
            )}
          </div>
        </aside>
      </div>
      {createPortal(
        <DragOverlay dropAnimation={null}>
          {held && (
            <div className="w-fit max-w-full px-4 py-3 rounded-[12px] font-barlow font-bold text-[15px] leading-5 cursor-grabbing" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-a1)", color: "var(--gg-text)", boxShadow: "var(--gg-shadow-elevated)" }}>
              {nameOf(held)}
            </div>
          )}
        </DragOverlay>,
        document.body,
      )}
      </DndContext>

      {rangeExercise && (() => {
        const range = exerciseRepRange(rangeExercise, settings, usual.get(rangeExercise.id));
        return (
          <RepRangeModal
            initial={range}
            fallback={exerciseRepRange(rangeExercise, { ...settings, ranges: {} }, usual.get(rangeExercise.id))}
            initialSets={exerciseTargetSets(rangeExercise.id, settings).sets}
            fallbackSets={settings.defaultSets}
            suggests={settings.enabled ? suggestsFor(rangeExercise.id, settings) : null}
            timed={rangeExercise.timed}
            onSetTimed={(timed) => void saveExerciseTimed(rangeExercise.id, timed).catch(() => showToast("Nie udało się zapisać zmian"))}
            onClose={() => setRangeFor(null)}
            onSave={(next, sets, suggests) => {
              saveExerciseSuggests(rangeExercise.id, suggests);
              saveExerciseRange(rangeExercise.id, next);
              saveExerciseSets(rangeExercise.id, sets);
              setSettings(loadProgressionSettings());
              setRangeFor(null);
            }}
          />
        );
      })()}

      {menuDay && (
        <Modal isOpen onClose={() => setMenuFor(null)} title={menuDay.draft.name || "Dzień"} maxWidth="sm">
          <div className="flex flex-col gap-2">
            <Button variant="secondary" fullWidth onClick={() => { setMenuFor(null); addDay(menuDay.draft); }}>Powiel dzień</Button>
            {menuDay.plan && (
              <>
                <Button variant="secondary" fullWidth onClick={() => { setMenuFor(null); setHistoryOf(menuDay.plan); }}>Historia dnia</Button>
                <Button variant="secondary" fullWidth onClick={() => { setMenuFor(null); toggleOptional(menuDay.plan!); }}>
                  {menuDay.plan.dayOptional ? "Oznacz jako zwykły" : "Oznacz jako dodatkowy"}
                </Button>
              </>
            )}
            <Button variant="danger" fullWidth onClick={() => { setMenuFor(null); removeDay(menuDay); }}>Usuń dzień</Button>
          </div>
        </Modal>
      )}
      <Modal isOpen={planMenu} onClose={() => setPlanMenu(false)} title={savedName} maxWidth="sm">
        <div className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onClick={() => { setPlanMenu(false); setVersionsOpen(true); }}>Wersje planu</Button>
          <Button variant="secondary" fullWidth disabled={dirty} onClick={() => { setPlanMenu(false); setVersionTarget(version + 1); }}>Utwórz nową wersję</Button>
          {dirty && <p className="m-0 text-[13px] text-center" style={{ color: "var(--gg-text-muted)" }}>Najpierw zapisz zmiany</p>}
          {!ready && <Button variant="danger" fullWidth onClick={() => { setPlanMenu(false); setDeleteOpen(true); }}>Usuń plan</Button>}
        </div>
      </Modal>
      <PlanChangedModal
        now={changedTo}
        base={changedTo && bases.current[changedTo.id]}
        mine={changedTo && edits[changedTo.id]}
        onClose={() => setChangedTo(null)}
        onLoadNew={() => {
          if (changedTo) dropEdits(changedTo.id);
          setChangedTo(null);
        }}
        onSaveMine={() => {
          if (changedTo) bases.current[changedTo.id] = changedTo;
          setChangedTo(null);
          void save();
        }}
      />
      <NewVersionConfirm isOpen={versionTarget !== null} onConfirm={createVersion} onClose={() => setVersionTarget(null)} />
      {versionsOpen && (programId ? <ProgramVersionsModal days={savedDays} onClose={() => setVersionsOpen(false)} /> : <PlanVersionsModal planId={current.key} onClose={() => setVersionsOpen(false)} onOpenWorkout={onOpenWorkout} />)}
      {historyOf && <DayHistoryModal day={historyOf} onClose={() => setHistoryOf(null)} />}
      {pending && <UndoToast message="Usunięto dzień" onUndo={undo} />}
      <ConfirmModal
        title="Usuń plan"
        message={deleteOpen ? `Usunąć plan „${savedName}”${programId ? " ze wszystkimi dniami" : ""}?` : null}
        confirmLabel="Usuń plan"
        onConfirm={deleteAll}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}

const Dots = () => (
  <svg className="gg-icon" width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
  </svg>
);
