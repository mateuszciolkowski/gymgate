import { Button, Modal } from "@/components/ui";

interface SupersetDialogProps {
  isOpen: boolean;
  /** The exercise being paired: "Z czym połączyć <nazwa>?" */
  exerciseName: string;
  /** Other exercises of this workout that are not in a pair. */
  workoutChoices: Array<{ itemId: string; name: string }>;
  /** The plan the workout was started from (null without one) and its exercises not yet added. */
  planName: string | null;
  planChoices: Array<{ exerciseId: string; name: string }>;
  onPickItem: (itemId: string) => void;
  onPickPlanExercise: (exerciseId: string) => void;
  /** Opens the exercise picker; its choice is added with the new pair. */
  onAddNew: () => void;
  onClose: () => void;
}

/** "Superseria" (#341): what to pair an exercise with during a workout. The pair is stored on the workout only, never in the plan. */
export function SupersetDialog({ isOpen, exerciseName, workoutChoices, planName, planChoices, onPickItem, onPickPlanExercise, onAddNew, onClose }: SupersetDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Superseria" maxWidth="sm">
      <div className="flex flex-col gap-2.5" data-testid="superset-dialog">
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Z czym połączyć {exerciseName}?</p>
        {workoutChoices.length > 0 && (
          <>
            <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>W tym treningu</span>
            {workoutChoices.map((c) => (
              <Button key={c.itemId} variant="secondary" size="lg" fullWidth data-testid={`superset-pick-item-${c.itemId}`} onClick={() => onPickItem(c.itemId)}>
                {c.name}
              </Button>
            ))}
          </>
        )}
        {planName && planChoices.length > 0 && (
          <>
            <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>Z planu {planName}</span>
            {planChoices.map((c) => (
              <Button key={c.exerciseId} variant="secondary" size="lg" fullWidth data-testid={`superset-pick-plan-${c.exerciseId}`} onClick={() => onPickPlanExercise(c.exerciseId)}>
                {c.name}
              </Button>
            ))}
          </>
        )}
        <button
          type="button"
          data-testid="superset-add-new"
          onClick={onAddNew}
          className="w-full bg-transparent cursor-pointer rounded-[12px] text-[14px] font-medium"
          style={{ padding: "13px 0", border: "1.5px dashed var(--gg-border-med)", color: "var(--gg-text-muted)" }}
        >
          + Dodaj nowe ćwiczenie
        </button>
        <Button variant="ghost" size="lg" fullWidth onClick={onClose}>Anuluj</Button>
      </div>
    </Modal>
  );
}
