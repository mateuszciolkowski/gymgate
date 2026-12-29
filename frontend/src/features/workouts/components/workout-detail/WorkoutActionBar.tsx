import { useEffect, useState } from "react";
import { buttonVariantStyle } from "@/components/ui/buttonStyles";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { FORWARD_WHEEL_ATTR } from "@/components/layouts/bottomBar";
import { CustomTimerChip } from "./CustomTimerChip";
import { RestOfferBar } from "./RestOfferBar";
import { RestTimerChip } from "./RestTimerChip";

interface WorkoutActionBarProps {
  isCompleted: boolean;
  isEditMode: boolean;
  /** Active workout: the rest timer (#339) and the user's own (#607) show above the bar for this workout. */
  workoutId?: string;
  /** Every exercise has its planned sets: "Zakończ trening" becomes the main action (ADR 076). */
  allDone?: boolean;
  onAddExercise: () => void;
  onComplete: () => void;
}

const isField = (el: EventTarget | null) => el instanceof HTMLElement && el.matches("input, textarea, select");

/** True while a text field has focus, i.e. while the on-screen keyboard is likely open. */
function useFieldFocused() {
  const [focused, setFocused] = useState(() => isField(document.activeElement));
  useEffect(() => {
    const onIn = (e: FocusEvent) => setFocused(isField(e.target));
    const onOut = (e: FocusEvent) => setFocused(isField(e.relatedTarget));
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    // Safari sends no focusout when the focused field is taken off the page (the set editor closing after a save), and
    // the bar stayed hidden until the workout was opened again (#509).
    const removed = new MutationObserver(() => setFocused(isField(document.activeElement)));
    removed.observe(document.body, { childList: true, subtree: true });
    return () => {
      removed.disconnect();
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);
  return focused;
}

const plusIcon = (
  <ThemedIcon id="plus" size={15}>
    <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="12" y1="5" x2="12" y2="20" />
      <line x1="4" y1="12" x2="20" y2="12" />
    </svg>
  </ThemedIcon>
);

/** The buttons take the theme's button tokens through `.gg-btn` (ADR 032). */
const secondary = { background: "var(--gg-surface)", border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" };

/**
 * Active workout: a bar stuck to the bottom of the screen with "Dodaj ćwiczenie" / "Zakończ trening", in place of the tab
 * bar and hidden while the keyboard is open (#206). Edit mode of a completed workout: "Dodaj ćwiczenie" under the list.
 */
export function WorkoutActionBar({ isCompleted, isEditMode, workoutId, allDone = false, onAddExercise, onComplete }: WorkoutActionBarProps) {
  const fieldFocused = useFieldFocused();

  if (isCompleted) {
    if (!isEditMode) return null;
    return (
      <button
        onClick={() => onAddExercise()}
        className="gg-btn w-full mt-3 py-3 px-3 font-bold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
        style={secondary}
      >
        {plusIcon}
        <span>Dodaj ćwiczenie</span>
      </button>
    );
  }

  if (fieldFocused) return null;
  // Positioned against the app frame like the tab bar (MainLayout), so it stays at the bottom whatever the list length.
  // The content keeps room for it (BOTTOM_BAR_SPACE) and a wheel over it scrolls the content (#345).
  return (
    <div
      {...{ [FORWARD_WHEEL_ATTR]: "" }}
      className="absolute bottom-0 left-0 right-0 z-30 flex flex-col items-center gap-2 pointer-events-none"
      style={{ padding: "0.5rem 1rem max(1rem, env(safe-area-inset-bottom, 1rem))" }}
    >
      {workoutId && <CustomTimerChip workoutId={workoutId} />}
      {workoutId && <RestOfferBar workoutId={workoutId} />}
      {workoutId && <RestTimerChip workoutId={workoutId} />}
      <div
        data-testid="workout-action-bar"
        className="gg-action-bar grid grid-cols-2 gap-2 w-full max-w-md rounded-full p-1.5 pointer-events-auto"
        style={{
          background: "var(--gg-nav-bg)",
          border: "1px solid var(--gg-border-med)",
          boxShadow: "var(--gg-shadow-elevated)",
          backdropFilter: "blur(20px)",
        }}
      >
        <button
          data-tour="add"
          onClick={() => onAddExercise()}
          className="gg-btn gg-btn-round min-h-12 px-3 font-bold text-[14px] whitespace-nowrap flex max-[379px]:[&_svg]:hidden items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
          style={secondary}
        >
          {plusIcon}
          <span>Dodaj ćwiczenie</span>
        </button>
        <button
          data-tour="finish"
          onClick={onComplete}
          className="gg-btn gg-btn-round min-h-12 px-3 font-bold text-[14px] whitespace-nowrap flex max-[379px]:[&_svg]:hidden items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
          style={allDone ? buttonVariantStyle("primary") : secondary}
        >
          <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12l5 5 9-9" />
          </svg>
          <span>Zakończ trening</span>
        </button>
      </div>
    </div>
  );
}
