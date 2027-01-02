import { useEffect, useRef } from "react";

const open = new Set<() => Promise<void>>();

/** Writes every note still being typed; "Zakończ trening" waits for it. */
export const saveOpenNotes = async (): Promise<void> => {
  await Promise.all([...open].map((save) => save()));
};

/**
 * The exercise note being typed is never lost (owner's decision, audit 2027-01-02): it is written when the workout is
 * finished, when its card leaves the screen and when the app is hidden. "Anuluj" still throws it away.
 */
export function useOpenNote(editing: boolean, value: string, saved: string, write: (notes: string) => Promise<unknown>) {
  const latest = useRef({ value, saved, write });
  latest.current = { value, saved, write };
  const closed = useRef(false);
  useEffect(() => {
    if (!editing) return;
    // The last text written from here: the saved note comes back only with the next render.
    let written: string | null = null;
    const save = async () => {
      const notes = latest.current.value.trim();
      if (notes === (written ?? latest.current.saved)) return;
      written = notes;
      await latest.current.write(notes);
    };
    const quietly = () => void save().catch(() => {});
    const onHide = () => {
      if (document.visibilityState === "hidden") quietly();
    };
    open.add(save);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      open.delete(save);
      document.removeEventListener("visibilitychange", onHide);
      if (!closed.current) quietly();
      closed.current = false;
    };
  }, [editing]);
  /** The editor was closed by a button, which has already decided about the text. */
  return () => {
    closed.current = true;
  };
}
