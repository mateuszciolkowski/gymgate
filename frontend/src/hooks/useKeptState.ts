import { createContext, useCallback, useContext, useState, type Dispatch, type SetStateAction } from "react";

/** Values of `useKeptState`, held by AuthenticatedApp: they live until logout or a page reload. */
export const KeptStateContext = createContext<Map<string, unknown> | null>(null);

/**
 * `useState` that survives the screen's unmount: opening a sub-screen unmounts the tab, and going back must find its
 * filters as they were. The app keeps its tabs mounted, so it needs nothing like this. A null key keeps nothing.
 */
export function useKeptState<T>(key: string | null, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const store = useContext(KeptStateContext);
  const [value, setValue] = useState<T>(() => (key && store?.has(key) ? (store.get(key) as T) : initial));
  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (next) =>
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        if (key) store?.set(key, v);
        return v;
      }),
    [key, store],
  );
  return [value, set];
}
