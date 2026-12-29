import { useEffect, useRef, useState, type ReactNode } from "react";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useData } from "@/contexts/data";
import { useAuth } from "@/contexts/AuthContext";
import type { WorkoutPlan } from "@/types";
import { Button, ConfirmModal, FormField, IconButton, Modal, ScreenHeader, TextField } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { planTabs } from "@/utils/planTabs";
import { dayOrderChanges, dayTitle, groupPlanDays, newProgramError, programRename, programVersion, versionBumps } from "@/utils/planDays";
import { showRetryToast, showToast } from "@/utils/toast";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { DayHistoryModal, ProgramVersionsModal } from "./ProgramVersionsModal";

interface PlanEditScreenProps {
  /** A new plan for everybody (ADR 132). */
  asReady?: boolean;
  programId: string;
  /** A new plan still without days (ADR 070): its name; nothing is saved until its first day is. */
  draftName?: string | null;
  onBack: () => void;
  /** Opens the plan form for one day. */
  onEditPlan: (plan: WorkoutPlan) => void;
  /** "+ Dodaj dzień": the form as a new day of this plan (ADR 070). */
  onCreatePlan: (plan: { programId: string; programName: string }) => void;
}

const exerciseCount = (n: number) => `${n} ${n === 1 ? "ćwiczenie" : n < 5 ? "ćwiczenia" : "ćwiczeń"}`;

/** A day row, reordered by its handle (ADR 067). Also in the coach's editor (ADR 074). */
export function SortableDay({ id, children }: { id: string; children: (handle: ReactNode) => ReactNode }) {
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

function DayRow({ day, handle, onEdit, onDelete, onToggleOptional }: { day: WorkoutPlan; handle: ReactNode; onEdit: () => void; onDelete: () => void; onToggleOptional: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  return (
    <div className="gg-card gg-look-plan flex items-center gap-2" style={{ padding: "10px 12px", marginBottom: 10 }} data-testid={`plan-edit-day-${day.id}`}>
      {handle}
      <div className="flex-1 min-w-0">
        <h3 className="font-barlow font-bold leading-tight m-0 line-clamp-2" style={{ fontSize: 16, color: "var(--gg-text)" }}>{dayTitle(day)}</h3>
        <p className="text-[12px] m-0 mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
          {exerciseCount(day.items.length)}
          {day.dayOptional && (
            <span data-testid={`plan-edit-extra-${day.id}`} className="gg-chip text-label font-bold px-2 py-0.5 rounded-full ml-2" style={{ color: "var(--gg-text-muted)" }}>
              Dodatkowy
            </span>
          )}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={onEdit}>Edytuj</Button>
      <IconButton label="Więcej" size={44} onClick={() => setMenuOpen(true)} aria-haspopup="dialog">
        <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, fontWeight: 700 }}>⋯</span>
      </IconButton>
      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={dayTitle(day)} maxWidth="sm">
        <div className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onClick={() => { setMenuOpen(false); setHistoryOpen(true); }}>
            Historia dnia
          </Button>
          <Button variant="secondary" fullWidth onClick={() => { setMenuOpen(false); onToggleOptional(); }}>
            {day.dayOptional ? "Oznacz jako zwykły" : "Oznacz jako dodatkowy"}
          </Button>
          <Button variant="danger" fullWidth onClick={() => { setMenuOpen(false); onDelete(); }}>
            Usuń dzień
          </Button>
        </div>
      </Modal>
      {historyOpen && <DayHistoryModal day={day} onClose={() => setHistoryOpen(false)} />}
    </div>
  );
}

/** "Edytuj plan" (ADR 068): a plan with days' name, its days' order, and each day edited on its own. */
export function PlanEditScreen({ programId, draftName, asReady = false, onBack, onEditPlan, onCreatePlan }: PlanEditScreenProps) {
  const { plans: allPlans, deletePlan, createPlanVersion, updatePlan } = useData();
  const { user } = useAuth();
  // An admin's edit of a ready plan (ADR 132).
  const ready = asReady || allPlans.some((p) => p.programId === programId && p.creatorUserId === null);
  const own = planTabs(allPlans, user?.id ?? "")[ready ? "builtin" : "mine"];
  const saved = groupPlanDays(own.filter((p) => p.programId === programId))[0] ?? null;
  // A new plan without days yet (ADR 070) shows as an empty plan; renaming it only changes the name kept here.
  const isDraft = !saved && draftName != null;
  const group = saved ?? (isDraft ? { key: programId, programId, name: draftName, days: [] as WorkoutPlan[] } : null);

  // A day deleted with undo hides at once and is deleted when "Cofnij" goes away (ADR 023); online only in the PWA.
  const removePlan = (planId: string) => {
    deletePlan(planId).catch(() => showRetryToast("Nie udało się usunąć dnia", () => removePlan(planId)));
  };
  const { pending, request, undo } = useUndoableSetDelete(removePlan);

  const [name, setName] = useState(group?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  // The save button is at the bottom, so leaving with an unsaved name asks first (#330). A draft's name goes with its first day.
  const { isDirty } = useFormDirty(saved?.name ?? "", saved ? name.trim() : "", () => saveName());
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  /** The version "Utwórz nową wersję planu" aims at, fixed when asked so a retry after a partial failure finishes it. */
  const [versionTarget, setVersionTarget] = useState<number | null>(null);
  /** Day order shown while a drag's new order is being saved (the plan update is not optimistic). */
  const [orderShown, setOrderShown] = useState<string[] | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Every day is gone (deleted here or elsewhere): nothing left to edit. A new plan waits for its first day.
  const gone = !group;
  useEffect(() => {
    if (gone) onBack();
  }, [gone, onBack]);
  if (!group) return null;

  const days = (orderShown ? orderShown.flatMap((id) => group.days.find((d) => d.id === id) ?? []) : group.days).filter((d) => d.id !== pending?.itemId);

  const saveName = async (): Promise<boolean> => {
    if (isDraft) return true;
    const { error, changes } = programRename(group.days, name, own.map((p) => p.name));
    if (error) {
      setNameError(error);
      nameRef.current?.focus(); // the field may be scrolled away from the button
      return false;
    }
    setSavingName(true);
    try {
      await Promise.all(changes.map((c) => updatePlan(c.id, { name: c.name, programName: c.programName })));
      showToast("Zapisano nazwę planu");
      return true;
    } catch (e) {
      setNameError(e instanceof Error ? e.message : "Nie udało się zmienić nazwy");
      return false;
    } finally {
      setSavingName(false);
    }
  };

  /** Saves the days' new order after a drop (ADR 067); only the days whose dayOrder changes are written. */
  const saveOrder = function save(ids: string[]) {
    setOrderShown(ids);
    Promise.all(dayOrderChanges(group.days, ids).map((c) => updatePlan(c.id, { dayOrder: c.dayOrder })))
      .then(() => setOrderShown(null))
      .catch(() => {
        setOrderShown(null);
        showRetryToast("Nie udało się zmienić kolejności dni", () => save(ids));
      });
  };

  const version = programVersion(group.days);

  const toggleOptional = function toggle(day: WorkoutPlan) {
    updatePlan(day.id, { dayOptional: !day.dayOptional }).catch(() => showRetryToast("Nie udało się zmienić dnia", () => toggle(day)));
  };

  const addDay = () => {
    if (!isDraft) return onCreatePlan({ programId, programName: group.name });
    const error = newProgramError(name, own);
    if (error) return setNameError(error);
    onCreatePlan({ programId, programName: name.trim() });
  };

  /** A new plan version (ADR 069): every day is raised to the target, one version step at a time. */
  const createVersion = async () => {
    if (versionTarget === null) return;
    for (const bump of versionBumps(group.days, versionTarget)) {
      for (let i = 0; i < bump.times; i++) await createPlanVersion(bump.id);
    }
    showToast(`Utworzono wersję ${versionTarget}`);
  };

  const deleteAll = function remove() {
    setDeleteOpen(false);
    if (!navigator.onLine) return showToast("Usuwanie planu wymaga internetu.");
    Promise.all(group.days.map((d) => deletePlan(d.id))).catch(() => showRetryToast("Nie udało się usunąć planu", remove));
  };

  return (
    <>
      <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
        <ScreenHeader title="Edytuj plan" onBack={onBack} />

        <form
          id="plan-name-form"
          className="mb-6"
          onSubmit={(e) => {
            e.preventDefault();
            void saveName();
          }}
        >
          <FormField label="Nazwa planu" error={nameError}>
            <TextField
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(null);
              }}
              maxLength={60}
            />
          </FormField>
        </form>

        {!isDraft && (
          <div className="flex flex-col gap-3 mb-6">
            <div className="flex items-center justify-between gap-3">
              <span data-testid="plan-edit-version" className="font-barlow font-bold text-[15px]" style={{ color: "var(--gg-text)" }}>
                Wersja {version}
              </span>
              <Button variant="secondary" onClick={() => setVersionsOpen(true)}>Wersje planu</Button>
            </div>
            <Button variant="secondary" fullWidth onClick={() => setVersionTarget(version + 1)}>Utwórz nową wersję planu</Button>
          </div>
        )}

        <h2 className="text-label font-bold uppercase tracking-wider mb-2" style={{ color: "var(--gg-text-muted)" }}>Dni</h2>
        {days.length === 0 && (
          <p className="text-[14px] mb-3" style={{ color: "var(--gg-text-muted)" }}>Plan nie ma jeszcze dni. Dodaj pierwszy dzień.</p>
        )}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={({ active, over }: DragEndEvent) => {
            const ids = days.map((d) => d.id);
            const from = ids.indexOf(String(active.id));
            const to = over ? ids.indexOf(String(over.id)) : -1;
            if (from < 0 || to < 0 || from === to) return;
            saveOrder(arrayMove(ids, from, to));
          }}
        >
          <SortableContext items={days.map((d) => d.id)} strategy={verticalListSortingStrategy}>
            {days.map((d) => (
              <SortableDay key={d.id} id={d.id}>
                {(handle) => (
                  <DayRow
                    day={d}
                    handle={handle}
                    onEdit={() => onEditPlan(d)}
                    onDelete={() => (navigator.onLine ? request(d.id, null) : showToast("Usuwanie planu wymaga internetu."))}
                    onToggleOptional={() => toggleOptional(d)}
                  />
                )}
              </SortableDay>
            ))}
          </SortableContext>
        </DndContext>

        <Button variant="secondary" fullWidth data-tour="newday another" onClick={addDay}>+ Dodaj dzień</Button>
        {!isDraft && (
          <div className="mt-8 flex flex-col gap-3">
            <Button type="submit" form="plan-name-form" size="lg" fullWidth loading={savingName} loadingText="Zapisywanie…" disabled={!isDirty}>
              Zapisz zmiany
            </Button>
            {!ready && <Button variant="danger" fullWidth onClick={() => setDeleteOpen(true)}>Usuń plan</Button>}
          </div>
        )}
      </div>
      <NewVersionConfirm isOpen={versionTarget !== null} onConfirm={createVersion} onClose={() => setVersionTarget(null)} />
      {versionsOpen && <ProgramVersionsModal days={group.days} onClose={() => setVersionsOpen(false)} />}
      {pending && <UndoToast message="Usunięto dzień" onUndo={undo} />}
      <ConfirmModal
        title="Usuń plan"
        message={deleteOpen ? `Usunąć plan „${group.name}” ze wszystkimi dniami?` : null}
        confirmLabel="Usuń plan"
        onConfirm={deleteAll}
        onClose={() => setDeleteOpen(false)}
      />
    </>
  );
}
