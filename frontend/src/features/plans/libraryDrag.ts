import { closestCenter, pointerWithin, type Active, type Collision, type CollisionDetection } from "@dnd-kit/core";

/** Dragging an exercise from the library into a day on the computer planner (D-232). */
export const PLAN_DROP_ID = "plan-drop";
const PREFIX = "library:";
export const libraryDragId = (exerciseId: string) => `${PREFIX}${exerciseId}`;
/** The exercise being dragged from the library; null for a row of the plan. */
export const draggedFromLibrary = (active: Pick<Active, "id"> | null): string | null => {
  const id = String(active?.id ?? "");
  return id.startsWith(PREFIX) ? id.slice(PREFIX.length) : null;
};

/** Rows are sorted as before; an exercise from the library finds the row nearest to the pointer, and only inside the plan. */
export const planCollisions: CollisionDetection = (args) => {
  const rows = args.droppableContainers.filter((c) => c.id !== PLAN_DROP_ID);
  if (draggedFromLibrary(args.active) === null) return closestCenter({ ...args, droppableContainers: rows });
  const plan = pointerWithin({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.id === PLAN_DROP_ID) });
  const pointer = args.pointerCoordinates;
  if (plan.length === 0 || !pointer) return [];
  let best: { hit: Collision; distance: number } | null = null;
  for (const row of rows) {
    const rect = args.droppableRects.get(row.id);
    if (!rect) continue;
    const middle = rect.top + rect.height / 2;
    const distance = Math.abs(pointer.y - middle);
    if (!best || distance < best.distance) best = { hit: { id: row.id, data: { droppableContainer: row, after: pointer.y > middle } }, distance };
  }
  return best ? [best.hit] : plan;
};
