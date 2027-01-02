import { workSets } from "@/utils/timedSets";
import { useState } from "react";
import type { WorkoutItem } from "@/types";
import { ActionList, ActionRow, Modal } from "@/components/ui";
import { ExercisePhotoButton } from "@/features/exercises/components/ExercisePhotoButton";
import { GymPhoto } from "@/features/exercises/components/GymPhoto";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { mainParts } from "@/features/exercises/musclePick";
import { bodyPartLabel } from "@/utils/muscles";
import type { WeightUnit } from "@/utils/weightUnit";
import { workoutLine } from "@/utils/workoutLine";

interface WorkoutItemHeaderProps {
  item: WorkoutItem;
  /** Gym of the workout: the menu then has "Moje zdjęcie" (#502, #656), except on a machine, which has its own photo (ADR 165). */
  gymId?: string | null;
  exerciseNumber: number;
  /** Planned working sets (#304): "1 z 3 serii" under the name. */
  targetSets: number;
  /** The rep range, shown next to the sets on the open exercise of a workout in progress. */
  reps?: { repMin: number; repMax: number } | null;
  isExpanded: boolean;
  canEdit: boolean;
  canSwap: boolean;
  /** The carry-over note from the previous session. */
  noteToDisplay?: string | null;
  /** Missing for the exercise that is a screen of its own (ADR 109): there is nothing to close. */
  onToggle?: () => void;
  onOpenSwap: () => void;
  onDelete: () => void;
  /** From the plan and still without a set: the menu says "Pomiń ćwiczenie" (#653). */
  skips?: boolean;
  /** "Zobacz historię" (#657); undefined hides the entry. */
  onOpenHistory?: () => void;
  /** "Brama szeroka · Dom" under the name (#304), with its photo, only for a machine the user named; plain text, the action is in the menu (#332). */
  machineChip?: { text: string; thumb: string | null } | null;
  /** "Która to maszyna?": a quiet button in the place of the machine, which can be left alone (ADR 169). */
  machineAsk?: { text: string; thumbs: string[]; onOpen: () => void } | null;
  /** Machine-type exercise that can be edited: "Wybierz maszynę" in the menu opens the machine sheet. */
  onOpenMachine?: () => void;
  /** Current machine shown under "Wybierz maszynę", e.g. "Zwykła maszyna · FitFabric". */
  machineLabel?: string;
  /** The exercise already has a note: the menu says "Edytuj notatkę", else "Dodaj notatkę" (#334). */
  hasNote?: boolean;
  /** Opens the note editor; undefined hides the menu entry. */
  onEditNote?: () => void;
  /** "Ostatnio" and "Rekord" moved off the card (#333): one tap away, at the top of the menu. */
  info?: { last?: string; record?: string };
  /** "A1", "B2", … when in a superset pair (#341): replaces the #n marker. */
  supersetLabel?: string | null;
  /** A screen of its own (ADR 109). "alone": its tab has the number too, so a narrow phone gives its place to the name. */
  onTab?: "alone" | "pair";
  /** "⇄ Połącz w superserię" in the menu (opens the choice dialog); undefined hides the entry. */
  onOpenSuperset?: () => void;
  /** "Rozłącz superserię" in the menu; undefined hides the entry. */
  onUnlinkSuperset?: () => void;
  /** Measured in time (#591); the switch in the menu says what a tap changes. */
  timed?: boolean;
  onToggleTimed?: () => void;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
}

const CHECK = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Zrobione">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/**
 * The clickable header of an exercise (ADR 080). Closed: one row with the number (✓ when done), the name and what is done or
 * planned. Open: a larger name, the photo, "⋯" (note, machine, swap, delete sheet; #334), the machine (#304) and the carry-over note.
 */
export function WorkoutItemHeader({
  item,
  gymId,
  exerciseNumber,
  targetSets,
  reps,
  isExpanded,
  canEdit,
  canSwap,
  noteToDisplay,
  onToggle,
  onOpenSwap,
  onDelete,
  skips = false,
  onOpenHistory,
  machineChip,
  machineAsk,
  onOpenMachine,
  machineLabel,
  hasNote = false,
  onEditNote,
  info,
  supersetLabel,
  onTab,
  onOpenSuperset,
  onUnlinkSuperset,
  timed = false,
  onToggleTimed,
  unit,
}: WorkoutItemHeaderProps) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  // The rare actions wait behind "Więcej" (ADR 151); a single one needs no second step.
  const [rareOpen, setRareOpen] = useState(false);
  const ownPhoto = canEdit && !!gymId && !onOpenMachine;
  const rareCount = [ownPhoto, onToggleTimed, canEdit && onOpenSuperset, canEdit && onUnlinkSuperset].filter(Boolean).length;
  const done = workSets(item.sets).length >= targetSets;
  const runAction = (action: () => void) => () => {
    setActionsOpen(false);
    action();
  };
  const infoLines = (info?.last || info?.record) && (
    <span data-testid={`workout-item-info-${item.id}`} className="block text-label num-tabular" style={{ color: "var(--gg-text-muted)" }}>
      {info.last && <span className="block">Ostatnio: <strong className="font-semibold" style={{ color: "var(--gg-text-sub)" }}>{info.last}</strong></span>}
      {info.record && <span className="block">Rekord: <strong className="font-semibold" style={{ color: "var(--gg-a2)" }}>{info.record}</strong></span>}
    </span>
  );
  const rareActions = (
    <>
      {ownPhoto && <ActionRow label="Moje zdjęcie" testId={`workout-item-photo-${item.id}`} onClick={runAction(() => setPhotoOpen(true))} />}
      {onToggleTimed && <ActionRow label={timed ? "Zapisuj powtórzenia, nie czas" : "Zapisuj czas, nie powtórzenia"} testId={`workout-item-measure-${item.id}`} onClick={runAction(onToggleTimed)} />}
      {canEdit && onOpenSuperset && <ActionRow label="Połącz w superserię" testId={`workout-item-superset-link-${item.id}`} onClick={runAction(onOpenSuperset)} />}
      {canEdit && onUnlinkSuperset && <ActionRow label="Rozłącz superserię" testId={`workout-item-superset-unlink-${item.id}`} onClick={runAction(onUnlinkSuperset)} />}
    </>
  );
  return (
    <>
      {/* The name is the toggle, stretched over the whole header; the photo and "⋯" lie above it as buttons of their own. */}
      <div className={`relative w-full text-left transition-colors px-3.5 ${isExpanded ? "py-3" : "py-2 min-h-[60px] grid content-center"}`}>
        <div className="flex items-center gap-3">
          <span
            data-testid={supersetLabel ? `workout-item-superset-${item.id}` : undefined}
            className={`gg-index gg-look-fill gg-marker num-tabular${onTab === "alone" ? " gg-marker-on-tab" : ""}${done && (onTab || !isExpanded) ? " gg-marker-done" : isExpanded ? " gg-marker-open" : ""}`}
          >
            {supersetLabel ?? (done && (onTab || !isExpanded) ? CHECK : exerciseNumber)}
          </span>
          <div className="flex-1 min-w-0">
            <h3
              className={`m-0 font-barlow break-words ${isExpanded ? "font-bold text-[17px]" : "font-semibold text-[15px]"} leading-snug`}
              style={{ color: done && !isExpanded ? "var(--gg-text-sub)" : "var(--gg-text)" }}
            >
              {onToggle ? (
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={onToggle}
                  className="gg-stretched p-0 border-none bg-transparent text-left cursor-pointer"
                  style={{ font: "inherit", color: "inherit", letterSpacing: "inherit", textTransform: "inherit" }}
                >
                  {item.exercise.name}
                </button>
              ) : item.exercise.name}
            </h3>
            <p data-testid={`workout-item-sets-${item.id}`} className="m-0 text-[13px] leading-snug num-tabular" style={{ color: isExpanded ? "var(--gg-text-sub)" : "var(--gg-text-muted)" }}>
              {supersetLabel && done && <span style={{ color: "var(--gg-a2)" }}>✓ </span>}
              {/* A narrow card breaks between the pieces, not inside "6-8 powt.". */}
              {workoutLine({ parts: mainParts(item.exercise).map(bodyPartLabel).join(", "), sets: item.sets, target: targetSets, open: isExpanded, reps, unit })
                .split(" · ")
                .map((piece, i) => <span key={piece}>{i > 0 && " · "}<span className="inline-block">{piece}</span></span>)}
            </p>
          </div>
          {isExpanded && (
            <span className="relative z-[1] flex empty:hidden">
              <ExercisePhotoButton photos={item.exercise.photos} exerciseName={item.exercise.name} thumbnail size={44} />
            </span>
          )}
          {isExpanded && (canSwap || canEdit) ? (
            <button
              type="button"
              data-testid={`workout-item-more-${item.id}`}
              aria-label="Więcej akcji"
              onClick={() => {
                setRareOpen(false);
                setActionsOpen(true);
              }}
              className="relative z-[1] -mr-2 w-11 h-11 shrink-0 p-0 rounded-lg border-none bg-transparent cursor-pointer flex items-center justify-center"
              style={{ color: "var(--gg-text-sub)" }}
            >
              <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="2"/>
                <circle cx="12" cy="12" r="2"/>
                <circle cx="19" cy="12" r="2"/>
              </svg>
            </button>
          ) : (
            <svg
              className="gg-icon shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"
              stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
              style={{ color: "var(--gg-text-muted)", transform: isExpanded ? "rotate(180deg)" : undefined }}
            >
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          )}
        </div>
        {isExpanded && machineChip && (
          <span
            data-testid={`workout-item-machine-chip-${item.id}`}
            className="gg-look-row mt-2 inline-flex items-center gap-2 max-w-full align-top text-label font-semibold px-2 py-0.5 rounded-lg"
            style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)", color: "var(--gg-text-sub)" }}
          >
            {machineChip.thumb && <MachineThumb thumb={machineChip.thumb} size={28} />}
            <span className="truncate">{machineChip.text}</span>
          </span>
        )}

        {isExpanded && machineAsk && (
          <button
            type="button"
            data-testid={`workout-item-machine-ask-${item.id}`}
            onClick={(e) => {
              e.stopPropagation();
              machineAsk.onOpen();
            }}
            className="hit-44 mt-2 flex items-center gap-2 max-w-full text-left text-label font-semibold px-2 py-1 rounded-lg bg-transparent cursor-pointer"
            style={{ border: "1px dashed var(--gg-border-med)", color: "var(--gg-text-sub)" }}
          >
            {machineAsk.thumbs.map((thumb, i) => <MachineThumb key={i} thumb={thumb} size={28} />)}
            <span>{machineAsk.text}</span>
          </button>
        )}

        {/* Carry-over note directly in header */}
        {isExpanded && noteToDisplay && (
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
      <Modal isOpen={actionsOpen} onClose={() => setActionsOpen(false)} title={item.exercise.name} maxWidth="sm" onBack={rareOpen ? () => setRareOpen(false) : undefined}>
        <div className="flex flex-col gap-3">
          {rareOpen ? <ActionList>{rareActions}</ActionList> : (
            <>
              {!onOpenHistory && infoLines}
              <ActionList>
                {onOpenHistory && <ActionRow label="Zobacz historię" desc={infoLines} testId={`workout-item-history-${item.id}`} onClick={runAction(onOpenHistory)} />}
                {onOpenMachine && <ActionRow label="Wybierz maszynę" value={machineLabel} testId={`workout-item-machine-${item.id}`} onClick={runAction(onOpenMachine)} />}
                {canEdit && onEditNote && <ActionRow label={hasNote ? "Edytuj notatkę" : "Dodaj notatkę"} testId={`workout-item-note-${item.id}`} onClick={runAction(onEditNote)} />}
                {canSwap && <ActionRow label="Zamień na alternatywę" testId={`workout-item-swap-${item.id}`} onClick={runAction(onOpenSwap)} />}
                {rareCount === 1 && rareActions}
                {rareCount > 1 && <ActionRow label="Więcej" testId={`workout-item-rare-${item.id}`} onClick={() => setRareOpen(true)} />}
              </ActionList>
              {canEdit && (
                <ActionList>
                  <ActionRow danger={!skips} label={skips ? "Pomiń ćwiczenie" : "Usuń ćwiczenie"} testId={`workout-item-delete-${item.id}`} onClick={runAction(onDelete)} />
                </ActionList>
              )}
            </>
          )}
        </div>
      </Modal>
      {gymId && (
        <Modal isOpen={photoOpen} onClose={() => setPhotoOpen(false)} title={item.exercise.name} subtitle="Moje zdjęcie" maxWidth="md">
          <GymPhoto exerciseId={item.exerciseId} gymId={gymId} />
        </Modal>
      )}
    </>
  );
}
