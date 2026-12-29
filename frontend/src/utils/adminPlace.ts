import { useEffect, useRef, useSyncExternalStore } from "react";

/** What the admin has open and what they are doing with it (ADR 132); the open screen says it, `AdminBar` shows it. */
export interface AdminPlace {
  /** What is open: an exercise, a plan, a person. */
  name: string;
  editing: boolean;
  /** Instead of "Edytujesz": "Scalasz", "Dodajesz". */
  doing?: string;
  /** A change here is seen by everybody. */
  forAll?: boolean;
}

let place: AdminPlace | null = null;
let owner: symbol | null = null;
const listeners = new Set<() => void>();
const set = (next: AdminPlace | null, by: symbol | null) => {
  place = next;
  owner = by;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Shows the place while the calling screen is open; null = this screen says nothing. */
export function useAdminPlace(next: AdminPlace | null): void {
  const id = useRef(Symbol("place"));
  const { name, editing, doing, forAll } = next ?? {};
  useEffect(() => {
    const by = id.current;
    if (name === undefined) return;
    set({ name, editing: editing!, doing, forAll }, by);
    return () => {
      // The next screen may have said its place already.
      if (owner === by) set(null, null);
    };
  }, [name, editing, doing, forAll]);
}

export const useShownPlace = (): AdminPlace | null => useSyncExternalStore(subscribe, () => place);
