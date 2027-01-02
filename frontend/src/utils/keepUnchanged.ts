function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * The list read again after a refresh, with the objects already on the screen wherever nothing changed, and the very same
 * list when nothing changed at all. The refresh runs every 2 minutes and a new list makes every screen count its
 * statistics from the whole history again.
 */
export function keepUnchanged<T extends object>(before: T[], after: T[], idOf: (row: T) => unknown = (row) => (row as { id?: unknown }).id): T[] {
  const old = new Map(before.map((row) => [idOf(row), row]));
  const list = after.map((row) => {
    const known = old.get(idOf(row));
    return known && same(known, row) ? known : row;
  });
  return list.length === before.length && list.every((row, i) => row === before[i]) ? before : list;
}
