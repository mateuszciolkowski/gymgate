import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Exercise } from "@/types";
import { Button, IconButton } from "@/components/ui";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";
import { ExerciseList } from "./ExerciseList";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

interface ExerciseSelectionModalProps {
  onClose: () => void;
  onSelectExercise: (exerciseId: string) => void;
  existingExerciseIds: string[];
  onCreateNewExercise?: () => void;
  /** Picking an alternative for this exercise: its other versions first (#304). */
  familyOf?: string;
  /** Heading; "Wybierz ćwiczenie" by default. */
  title?: string;
  /** Pick from this list (another person's exercises, ADR 074) instead of the signed-in user's. */
  exercises?: Exercise[];
}

export function ExerciseSelectionModal({
  onClose,
  onSelectExercise,
  existingExerciseIds,
  onCreateNewExercise,
  familyOf,
  title = "Wybierz ćwiczenie",
  exercises,
}: ExerciseSelectionModalProps) {
  useEffect(() => {
    const scrollY = window.scrollY;
    const prev = {
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    };
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";
    return () => {
      Object.assign(document.body.style, prev);
      window.scrollTo(0, scrollY);
    };
  }, []);

  const blurActive = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, []);

  const handleClose = useCallback(() => { blurActive(); onClose(); }, [blurActive, onClose]);
  const handleSelect = useCallback((id: string) => { blurActive(); onSelectExercise(id); }, [blurActive, onSelectExercise]);
  const handleCreate = useCallback(() => { blurActive(); onCreateNewExercise?.(); }, [blurActive, onCreateNewExercise]);

  const panelRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(panelRef, true, handleClose);

  // In the body, like Modal: inside the screen it took the height of the whole plan form, not of the phone.
  return createPortal(
    <div
      data-testid="exercise-picker"
      className="fixed inset-0 z-50 flex items-end wide:items-center justify-center overflow-hidden"
      onClick={(e) => { e.stopPropagation(); handleClose(); }}
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
      role="presentation"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="outline-none w-full max-w-2xl flex flex-col overflow-hidden h-[90%] wide:h-[min(86%,900px)] rounded-t-3xl wide:rounded-3xl"
        style={{
          background: "var(--gg-surface)",
          border: "1.5px solid var(--gg-border-med)",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.6)",
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {/* Handle */}
        <div className="flex-shrink-0 flex flex-col px-5 pt-5 pb-3"
          style={{ borderBottom: "1px solid var(--gg-border)" }}
        >
          <div
            className="mx-auto mb-4 wide:hidden"
            style={{ width: 40, height: 4, borderRadius: 2, background: "var(--gg-surface3)" }}
          />
          <div className="flex items-center justify-between mb-3">
            {/* "Alternatywa dla: <long name>" gets a section-heading size so it fits in about two lines. */}
            <h2
              className="font-barlow font-black min-w-0 leading-tight"
              style={{ fontSize: familyOf ? 18 : 24, color: "var(--gg-text)" }}
            >
              {title}
            </h2>
            <IconButton label="Zamknij" size={32} onClick={handleClose}>
              <ThemedIcon id="close" size={15} style={{ color: "var(--gg-text)" }}>
                <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </ThemedIcon>
            </IconButton>
          </div>
          {onCreateNewExercise && (
            <Button
              fullWidth
              onClick={handleCreate}
              icon={
                <svg className="gg-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--gg-on-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="4" x2="12" y2="20"/>
                  <line x1="4" y1="12" x2="20" y2="12"/>
                </svg>
              }
            >
              Dodaj nowe ćwiczenie
            </Button>
          )}
        </div>

        <div
          data-testid="exercise-picker-list"
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain scrollbar-hide"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <ExerciseList
            mode="select"
            onSelectExercise={handleSelect}
            excludeExerciseIds={existingExerciseIds}
            familyOf={familyOf}
            exercises={exercises}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
