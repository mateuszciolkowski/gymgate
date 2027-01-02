import { Fragment, useCallback, useState, type ComponentProps, type ReactNode } from "react";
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortableRow } from "@/hooks/useSortableRow";
import type { Exercise } from "@/types";
import { ExerciseSelectionModal } from "@/features/exercises";
import { mainParts } from "@/features/exercises/musclePick";
import { bodyPartLabel } from "@/utils/muscles";
import { Button, IconButton, Modal } from "@/components/ui";
import { supersetLabels } from "@/utils/superset";
import { SupersetFrame } from "@/components/SupersetFrame";
import {
  MAX_PLAN_ALTERNATIVES,
  MAX_PLAN_EXERCISES,
  addAlternative,
  linkPlanItemWith,
  dropPlanItem,
  normalizePlanItems,
  planLinkChoices,
  removeAlternative,
  unlinkPlanItem,
  type PlanExerciseItem,
} from "../planDraft";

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
  extra?: PlanRowExtra;
}

/** What the computer planner adds to a row (ADR 095). */
export interface PlanRowExtra {
  /** After the body parts, e.g. the last result. */
  note?: string;
  /** Before "⋯", e.g. the planned sets and reps. */
  action?: ReactNode;
  /** On a line of its own under the name, where a phone has room for it. */
  below?: ReactNode;
}

type DragProps = Pick<ReturnType<typeof useSortableRow>, "attributes" | "listeners">;

/** One sortable block of the plan list: a single exercise or a superset pair (ADR 051), dragged as a whole. */
function SortableBlock({ id, children }: { id: string; children: (dragProps: DragProps) => React.ReactNode }) {
  const { attributes, listeners, ref, style } = useSortableRow(id);
  return <div ref={ref} style={style}>{children({ attributes, listeners })}</div>;
}

function SortableExerciseRow({ item, parts, alternatives, onRemove, onAddAlternative, onRemoveAlternative, supersetLabel, dragProps, onOpenMenu, extra }: SortableExerciseRowProps) {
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

  // Quiet on purpose: an alternative is an extra, and this stands on every row.
  const alternativeButton = alternatives.length < MAX_PLAN_ALTERNATIVES && (
      <button
        type="button"
        onClick={onAddAlternative}
        className="hit-44 shrink-0 border-none bg-transparent cursor-pointer p-0 text-label font-medium"
        style={{ color: "var(--gg-text-muted)" }}
      >
        + Alternatywa
      </button>
    );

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
            className="font-barlow font-bold text-[15px] line-clamp-2 m-0 leading-tight min-w-0"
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
        <div className="flex items-center justify-between gap-3 mt-0.5 min-h-5">
          <p className={`${extra ? "text-[13px] num-tabular" : "text-label"} m-0 min-w-0 truncate`} style={{ color: extra ? "var(--gg-text-sub)" : "var(--gg-text-muted)" }}>
            {[parts.map(bodyPartLabel).join(", "), extra?.note].filter(Boolean).join(" · ")}
          </p>
          {!extra?.below && alternativeButton}
        </div>
        {extra?.below && (
          <div className="flex items-center justify-between gap-3 mt-2">
            {extra.below}
            {alternativeButton}
          </div>
        )}
        {/* Alternatives (#295): swappable in a workout when the machine is taken; one row each, "lub <name>". */}
        {alternatives.length > 0 && (
          <div className="mt-2 flex flex-col gap-1">
            {alternatives.map((alt) => (
              <div
                key={alt.id}
                className="flex items-center gap-2 rounded-lg pl-2.5 pr-1 min-h-8"
                style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}
              >
                <span className="text-label font-bold" style={{ color: "var(--gg-a2)" }}>lub</span>
                <span className="flex-1 min-w-0 truncate text-label font-semibold" style={{ color: "var(--gg-text-sub)" }}>{alt.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAlternative(alt.id)}
                  className="hit-44 border-none bg-transparent cursor-pointer px-2 py-1 text-[15px] leading-none"
                  style={{ color: "var(--gg-text-muted)" }}
                  aria-label={`Usuń alternatywę ${alt.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {extra?.action}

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

interface PlanItemsEditorProps {
  items: PlanExerciseItem[];
  onChange: (update: (items: PlanExerciseItem[]) => PlanExerciseItem[]) => void;
  exercises: Exercise[];
  /** Another person's plan (ADR 074): the picker offers exactly `exercises`, without the signed-in user's own ones and history. */
  foreign?: boolean;
  onCreateNewExercise?: () => void;
  rowExtra?: (exerciseId: string) => PlanRowExtra;
  /** Shown on a computer in place of "Dodaj ćwiczenie": the exercise library stands beside the list (ADR 095). */
  libraryHint?: ReactNode;
  /** The screen around drags the rows together with its library (D-232); `at` = where a held exercise would go. */
  drop?: { at: number | null };
}

/** The rows' own drag context, unless the screen around already has one. */
function Sorting({ own, sensors, onDragEnd, children }: { own: boolean; children: ReactNode } & Pick<ComponentProps<typeof DndContext>, "sensors" | "onDragEnd">) {
  return own ? <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>{children}</DndContext> : children;
}

/** Where the exercise held over the plan would go; takes no room, so the rows stay still. */
const DropLine = () => (
  <div className="relative h-0 z-10" data-testid="plan-drop-line" aria-hidden="true">
    <span className="absolute left-0 right-0 -top-[6px] h-[3px] rounded-full" style={{ background: "var(--gg-a1)" }} />
  </div>
);

/** The exercises of one plan day: order, alternatives and supersets. Used by the plan form and the coach's editor. */
export function PlanItemsEditor({ items, onChange, exercises, foreign = false, onCreateNewExercise, rowExtra, libraryHint, drop }: PlanItemsEditorProps) {
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  /** The plan exercise whose alternative is being picked; null = picker closed. */
  const [alternativeFor, setAlternativeFor] = useState<string | null>(null);
  /** The exercise whose "⋯" menu is open, and the one a superset partner is being picked for. */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (over) onChange((prev) => dropPlanItem(prev, String(active.id), String(over.id)));
  }, [onChange]);

  const handleAddExercise = useCallback((exerciseId: string) => {
    const exercise = exercises.find((e) => e.id === exerciseId);
    if (!exercise) return;
    onChange((prev) => [
      ...prev,
      { exerciseId: exercise.id, name: exercise.name, muscleGroups: exercise.muscleGroups },
    ]);
    setShowExerciseModal(false);
  }, [exercises, onChange]);

  const handleRemove = useCallback((exerciseId: string) => {
    onChange((prev) => normalizePlanItems(prev.filter((i) => i.exerciseId !== exerciseId)));
  }, [onChange]);

  const handleAddAlternative = useCallback((alternativeId: string) => {
    if (alternativeFor) onChange((prev) => addAlternative(prev, alternativeFor, alternativeId));
    setAlternativeFor(null);
  }, [alternativeFor, onChange]);

  const resolveAlternatives = (item: PlanExerciseItem) =>
    (item.alternativeExerciseIds ?? []).flatMap((id) => {
      const ex = exercises.find((e) => e.id === id);
      return ex ? [{ id, name: ex.name }] : [];
    });

  const labels = supersetLabels(items);
  // Rows grouped for display: a pair of neighbours is one frame (the items are normalized after every change).
  const segments: number[][] = [];
  for (let i = 0; i < items.length; i++) {
    if (labels[i]?.endsWith("1") && labels[i + 1]?.endsWith("2")) { segments.push([i, i + 1]); i++; }
    else segments.push([i]);
  }
  const mark = drop?.at ?? null;
  const existingIds = items.map((i) => i.exerciseId);

  return (
    <>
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
          <Sorting own={!drop} sensors={sensors} onDragEnd={handleDragEnd}>
            <SortableContext
              items={items.map((i) => i.exerciseId)}
              strategy={verticalListSortingStrategy}
            >
              {segments.map((segment) => {
                const first = segment[0]!;
                return (
                  <Fragment key={items[first]!.exerciseId}>
                    {mark === first && <DropLine />}
                    <SortableBlock id={items[first]!.exerciseId}>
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
                              onRemoveAlternative={(id) => onChange((prev) => removeAlternative(prev, item.exerciseId, id))}
                              supersetLabel={labels[index] ?? null}
                              dragProps={dragProps}
                              onOpenMenu={() => setMenuFor(item.exerciseId)}
                              extra={rowExtra?.(item.exerciseId)}
                            />
                          );
                        });
                        return segment.length === 2 ? (
                          <SupersetFrame label="⇄ SUPERSERIA" testId={`plan-superset-frame-${first}`} onUnlink={() => onChange((prev) => unlinkPlanItem(prev, first))}>
                            {rows}
                          </SupersetFrame>
                        ) : (
                          rows
                        );
                      }}
                    </SortableBlock>
                  </Fragment>
                );
              })}
            </SortableContext>
          </Sorting>
        )}

        {libraryHint && (
          <p className="hidden wide:block m-0 py-3.5 px-4 text-center text-[13px] rounded-[12px]" style={{ border: `1.5px dashed var(${mark === items.length ? "--gg-a1" : "--gg-border-med"})`, color: mark === items.length ? "var(--gg-text)" : "var(--gg-text-muted)" }}>
            {libraryHint}
          </p>
        )}
        {items.length < MAX_PLAN_EXERCISES && (
          <button
            data-tour="pick"
            onClick={() => setShowExerciseModal(true)}
            className={`${libraryHint ? "wide:hidden " : ""}w-full flex items-center justify-center gap-2 text-[14px] font-medium rounded-[12px] border-none cursor-pointer`}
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
                <Button variant="secondary" size="lg" fullWidth data-testid={`plan-row-superset-unlink-${item.exerciseId}`} onClick={() => { onChange((prev) => unlinkPlanItem(prev, index)); setMenuFor(null); }}>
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
                  onClick={() => { onChange((prev) => linkPlanItemWith(prev, index, n, crypto.randomUUID())); setLinkFor(null); }}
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
          exercises={foreign ? exercises : undefined}
          title={`Alternatywa dla: ${items.find((i) => i.exerciseId === alternativeFor)?.name ?? ""}`}
          existingExerciseIds={[alternativeFor, ...(items.find((i) => i.exerciseId === alternativeFor)?.alternativeExerciseIds ?? [])]}
        />
      )}

      {showExerciseModal && (
        <ExerciseSelectionModal
          onClose={() => setShowExerciseModal(false)}
          onSelectExercise={handleAddExercise}
          existingExerciseIds={existingIds}
          onCreateNewExercise={onCreateNewExercise}
          exercises={foreign ? exercises : undefined}
        />
      )}
    </>
  );
}
