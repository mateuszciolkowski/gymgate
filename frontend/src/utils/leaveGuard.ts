/**
 * Forms with unsaved input register here (#330, `useFormDirty`), so a leave the form cannot see itself
 * (another tab, the drawer, the browser's close or reload) can ask first. The app copy is the `beforeRemove` listener.
 */
const dirtyForms = new Set<symbol>();

export function setFormDirty(id: symbol, dirty: boolean): void {
  if (dirty) dirtyForms.add(id);
  else dirtyForms.delete(id);
}

export function hasUnsavedForm(): boolean {
  return dirtyForms.size > 0;
}
