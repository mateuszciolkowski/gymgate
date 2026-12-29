/**
 * Forms with unsaved input register here (#330, `useFormDirty`), so a leave the form cannot see itself
 * (another tab, the drawer, the browser's close or reload) can ask first. The app copy is the `beforeRemove` listener.
 */

/** Saves the form; false = not saved, the form shows why. */
export type SaveForm = () => Promise<boolean>;

const dirtyForms = new Map<symbol, SaveForm | null>();
/** Forms whose input is kept as a draft (the coach's editor, ADR 074): leaving loses nothing, `save` sends it. */
const drafts = new Set<symbol>();
const listeners = new Set<() => void>();

/** For the admin's bar (ADR 132), which shows the state while the form is open. */
export const subscribeUnsaved = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function setFormDirty(id: symbol, dirty: boolean, save: SaveForm | null = null, isDraft = false): void {
  if (dirty) dirtyForms.set(id, save);
  else dirtyForms.delete(id);
  if (dirty && isDraft) drafts.add(id);
  else drafts.delete(id);
  listeners.forEach((l) => l());
}

/** Every unsaved form is a kept draft: the question is "send or keep", not "save or lose". */
export const onlyDrafts = (): boolean => dirtyForms.size > 0 && drafts.size === dirtyForms.size;

export function hasUnsavedForm(): boolean {
  return dirtyForms.size > 0;
}

/** Saves every unsaved form, for "Zapisz i wyjdź"; null when one of them has nothing to save with (e.g. a password change). */
export function unsavedFormsSave(): SaveForm | null {
  const saves = [...dirtyForms.values()];
  if (saves.length === 0 || saves.includes(null)) return null;
  return async () => {
    for (const save of saves) if (!(await save!())) return false;
    return true;
  };
}
