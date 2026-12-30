import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import type { Workout } from "@/types";
import { useRecordPlace } from "@/utils/recordPlaceStore";
import { computeWorkoutSummary, summaryRecords } from "@/utils/workoutSummary";
import { SharePanel } from "./SharePanel";

/** "Udostępnij" under a finished workout: the place to come back to and switch the link off (ADR 156). */
export function ShareButton({ workout, workouts }: { workout: Workout; workouts: Workout[] }) {
  const [open, setOpen] = useState(false);
  const place = useRecordPlace(workouts);
  const summary = open ? computeWorkoutSummary(workout.items, workout.durationSeconds ?? 0) : null;
  if (summary) summary.comparisons = summaryRecords(summary.exercises, workout, workouts, place);
  return (
    <>
      <Button variant="secondary" fullWidth className="mt-3" onClick={() => setOpen(true)}>Udostępnij</Button>
      {summary && (
        <Modal isOpen onClose={() => setOpen(false)} title="Udostępnij trening" maxWidth="md">
          <SharePanel workoutId={workout.id} workout={{ name: workout.workoutName || "Trening", date: workout.workoutDate }} summary={summary} />
        </Modal>
      )}
    </>
  );
}
