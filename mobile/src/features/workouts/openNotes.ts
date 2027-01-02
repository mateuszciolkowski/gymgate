import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";

const open = new Set<() => void>();

/** Writes every note still being typed, before "Zakończ trening". */
export const saveOpenNotes = (): void => open.forEach((save) => save());

/**
 * The exercise note being typed is never lost (owner's decision, audit 2027-01-02): it is written when the workout is
 * finished, when its card leaves the screen and when the app is hidden. "Anuluj" still throws it away.
 */
export function useOpenNote(editing: boolean, value: string, saved: string, write: (notes: string) => void) {
  const latest = useRef({ value, saved, write });
  useEffect(() => {
    latest.current = { value, saved, write };
  });
  const closed = useRef(false);
  useEffect(() => {
    if (!editing) return;
    // The last text written from here: the saved note comes back only with the next render.
    let written: string | null = null;
    const save = () => {
      const notes = latest.current.value.trim();
      if (notes === (written ?? latest.current.saved)) return;
      written = notes;
      latest.current.write(notes);
    };
    open.add(save);
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") save();
    });
    return () => {
      open.delete(save);
      sub.remove();
      if (!closed.current) save();
      closed.current = false;
    };
  }, [editing]);
  /** The editor was closed by a button, which has already decided about the text. */
  return useCallback(() => {
    closed.current = true;
  }, []);
}
