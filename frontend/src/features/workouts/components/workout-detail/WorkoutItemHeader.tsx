import { useState } from "react";
import type { WorkoutItem } from "@/types";
import { Button, Modal } from "@/components/ui";
import { ExercisePhotoButton } from "@/features/exercises/components/ExercisePhotoButton";
import { PartTags } from "@/features/exercises/components/ExerciseMusclesInfo";
import { setsWord } from "@/utils/plural";

interface WorkoutItemHeaderProps {
  item: WorkoutItem;
  exerciseNumber: number;
  /** Planned working sets (#304): the header shows "1/3 serie". */
  targetSets: number;
  isExpanded: boolean;
  canEdit: boolean;
  canSwap: boolean;
  /** The carry-over note from the previous session. */
  noteToDisplay?: string | null;
  onToggle: () => void;
  onOpenSwap: () => void;
  onDelete: () => void;
  /** "Brama szeroka · Dom" under the name (#304), only for a non-standard machine; plain text, the action is in the menu (#332). */
  machineChip?: string | null;
  /** Machine-type exercise that can be edited: "Wybierz maszynę" in the menu opens the machine sheet. */
  onOpenMachine?: () => void;
  /** Current machine shown under "Wybierz maszynę", e.g. "Standardowa · FitFabric". */
  machineLabel?: string;
  /** The exercise already has a note: the menu says "Edytuj notatkę", else "Dodaj notatkę" (#334). */
  hasNote?: boolean;
  /** Opens the note editor (expanding the card); undefined hides the menu entry. */
  onEditNote?: () => void;
  /** "Ostatnio" and "Rekord" moved off the card (#333): one tap away, at the top of the menu. */
  info?: { last?: string; record?: string };
  /** "A1", "B2", … when in a superset pair (#341): replaces the #n marker. */
  supersetLabel?: string | null;
  /** "⇄ Połącz w superserię" in the menu (opens the choice dialog); undefined hides the entry. */
  onOpenSuperset?: () => void;
  /** "Rozłącz superserię" in the menu; undefined hides the entry. */
  onUnlinkSuperset?: () => void;
}

/** The exercise card's clickable header: number and full-width name, machine chip (#304); then main-part tags and sets left, photo, "⋯" (note, machine, swap, delete sheet; #334) and chevron right; carry-over note. */
export function WorkoutItemHeader({
  item,
  exerciseNumber,
  targetSets,
  isExpanded,
  canEdit,
  canSwap,
  noteToDisplay,
  onToggle,
  onOpenSwap,
  onDelete,
  machineChip,
  onOpenMachine,
  machineLabel,
  hasNote = false,
  onEditNote,
  info,
  supersetLabel,
  onOpenSuperset,
  onUnlinkSuperset,
}: WorkoutItemHeaderProps) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const done = item.sets.length >= targetSets;
  const runAction = (action: () => void) => () => {
    setActionsOpen(false);
    action();
  };
  return (
    <>
      {/* The name is the toggle, stretched over the whole header; the photo and "⋯" lie above it as buttons of their own. */}
      <div className="relative w-full text-left transition-colors p-4">
        <div className="flex items-start gap-2">
          <span
            data-testid={supersetLabel ? `workout-item-superset-${item.id}` : undefined}
            className="gg-index gg-look-fill text-label num-tabular font-bold px-1.5 py-0.5 rounded-lg shrink-0"
            style={{ color: supersetLabel ? "var(--gg-a2)" : "var(--gg-text-sub)" }}
          >
            {supersetLabel ?? `#${exerciseNumber}`}
          </span>
          <h3
            className="font-barlow font-bold text-[15px] leading-snug break-words min-w-0"
            style={{ color: "var(--gg-text)" }}
          >
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={onToggle}
              className="gg-stretched p-0 border-none bg-transparent text-left cursor-pointer"
              style={{ font: "inherit", color: "inherit", letterSpacing: "inherit", textTransform: "inherit" }}
            >
              {item.exercise.name}
            </button>
          </h3>
        </div>
        {machineChip && (
          <span
            data-testid={`workout-item-machine-chip-${item.id}`}
            className="gg-look-row mt-1.5 inline-block max-w-full truncate align-top text-label font-semibold px-2 py-0.5 rounded-lg"
            style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)", color: "var(--gg-text-sub)" }}
          >
            {machineChip}
          </span>
        )}

        <div className="flex items-center justify-between gap-2 mt-2">
          <div className="flex-1 min-w-0">
            <PartTags exercise={item.exercise}>
              <span
                data-testid={`workout-item-sets-${item.id}`}
                className={`text-label ml-1 ${done ? "font-bold" : "font-medium"}`}
                style={{ color: done ? "var(--gg-a2)" : "var(--gg-text-muted)" }}
              >
                · {done && "✓ "}{item.sets.length}/{targetSets} {setsWord(targetSets)}
              </span>
            </PartTags>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="relative z-[1] flex empty:hidden">
              <ExercisePhotoButton photos={item.exercise.photos} exerciseName={item.exercise.name} thumbnail size={32} />
            </span>
            {(canSwap || canEdit) && (
              <button
                type="button"
                data-testid={`workout-item-more-${item.id}`}
                aria-label="Więcej akcji"
                onClick={() => setActionsOpen(true)}
                className="gg-icon-btn gg-look-fill hit-44 z-[1] w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center transition-colors"
                style={{ color: "var(--gg-text-muted)", minHeight: 32 }}
              >
                <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="12" r="2"/>
                  <circle cx="12" cy="12" r="2"/>
                  <circle cx="19" cy="12" r="2"/>
                </svg>
              </button>
            )}
            <div
              className="gg-icon-btn gg-look-fill w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ color: "var(--gg-text-muted)" }}
            >
              <svg className="gg-icon"
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                style={{
                  transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.15s ease",
                }}
              >
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </div>
          </div>
        </div>

        {/* Carry-over note directly in header */}
        {noteToDisplay && (
          <div
            className="gg-banner gg-look-row mt-2.5 flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg text-label"
          >
            <span className="shrink-0 font-bold" style={{ color: "var(--gg-a2)" }}>Uwaga:</span>
            <span className="italic truncate" style={{ color: "var(--gg-text-sub)" }}>
              "{noteToDisplay}"
            </span>
          </div>
        )}
      </div>

      {/* Outside the header: keys and clicks in the sheet must not toggle the card. */}
      <Modal isOpen={actionsOpen} onClose={() => setActionsOpen(false)} title={item.exercise.name} maxWidth="sm">
        <div className="flex flex-col gap-2.5">
          {(info?.last || info?.record) && (
            <div data-testid={`workout-item-info-${item.id}`} className="px-1 text-label num-tabular" style={{ color: "var(--gg-text-muted)" }}>
              {info.last && <div>Ostatnio: <strong className="font-semibold" style={{ color: "var(--gg-text-sub)" }}>{info.last}</strong></div>}
              {info.record && <div>Rekord: <strong className="font-semibold" style={{ color: "var(--gg-a2)" }}>{info.record}</strong></div>}
            </div>
          )}
          {canEdit && onEditNote && (
            <Button variant="secondary" size="lg" fullWidth data-testid={`workout-item-note-${item.id}`} onClick={runAction(onEditNote)}>
              {hasNote ? "Edytuj notatkę" : "Dodaj notatkę"}
            </Button>
          )}
          {onOpenMachine && (
            <Button variant="secondary" size="lg" fullWidth data-testid={`workout-item-machine-${item.id}`} onClick={runAction(onOpenMachine)}>
              <span className="flex flex-col items-center leading-tight">
                <span>Wybierz maszynę</span>
                {machineLabel && <span className="text-[12px] font-medium opacity-70">{machineLabel}</span>}
              </span>
            </Button>
          )}
          {canEdit && onOpenSuperset && (
            <Button variant="secondary" size="lg" fullWidth data-testid={`workout-item-superset-link-${item.id}`} onClick={runAction(onOpenSuperset)}>
              ⇄ Połącz w superserię
            </Button>
          )}
          {canEdit && onUnlinkSuperset && (
            <Button variant="secondary" size="lg" fullWidth data-testid={`workout-item-superset-unlink-${item.id}`} onClick={runAction(onUnlinkSuperset)}>
              Rozłącz superserię
            </Button>
          )}
          {canSwap && (
            <Button variant="secondary" size="lg" fullWidth data-testid={`workout-item-swap-${item.id}`} onClick={runAction(onOpenSwap)}>
              Zamień na alternatywę
            </Button>
          )}
          {canEdit && (
            <Button variant="danger" size="lg" fullWidth data-testid={`workout-item-delete-${item.id}`} onClick={runAction(onDelete)}>
              Usuń ćwiczenie
            </Button>
          )}
          <Button variant="ghost" size="lg" fullWidth onClick={() => setActionsOpen(false)}>
            Anuluj
          </Button>
        </div>
      </Modal>
    </>
  );
}
