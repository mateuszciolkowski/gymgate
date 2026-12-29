import { showToast } from "@/utils/toast";
import { fmtDuration } from "@/utils/formatDuration";
import { memo, useState, useEffect } from "react";
import { Modal, Button, FormField, Switch } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { GymField } from "@/features/gyms/GymField";
import type { GymChoice } from "@/utils/gyms";
import { localDayString, movedWorkoutDate, parseDay } from "@/utils/workoutDates";

interface WorkoutEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCompleted: boolean;
  initialData: {
    workoutName?: string | null;
    gymName?: string | null;
    gymId?: string | null;
    workoutDate: string;
    durationSeconds?: number | null;
    createdAt?: string;
    outsideGoal?: boolean;
  };
  onSave: (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate: string;
    durationSeconds?: number;
    outsideGoal?: boolean;
  }) => Promise<void> | void;
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 0,
  maxWidth: "100%",
  boxSizing: "border-box",
  padding: "11px 14px",
  borderRadius: 12,
  fontSize: 14,
  color: "var(--gg-text)",
  background: "var(--gg-surface2)",
  border: "1px solid var(--gg-border-med)",
  outline: "none",
  fontFamily: "inherit",
  // iOS/Safari ignores `width` on date & time inputs unless the native
  // appearance is disabled first — otherwise the control keeps its
  // intrinsic size and overflows the container.
  WebkitAppearance: "none",
  appearance: "none",
};

function calculateDurationSeconds(start: string, end: string): number {
  const [sh, sm] = (start || "00:00").split(":").map(Number);
  const [eh, em] = (end || "00:00").split(":").map(Number);
  const startSec = (sh || 0) * 3600 + (sm || 0) * 60;
  const endSec = (eh || 0) * 3600 + (em || 0) * 60;
  let diff = endSec - startSec;
  if (diff < 0) diff += 24 * 3600;
  return diff;
}

export const WorkoutEditModal = memo(function WorkoutEditModal({
  isOpen,
  onClose,
  isCompleted,
  initialData,
  onSave,
}: WorkoutEditModalProps) {
  const [workoutName, setWorkoutName] = useState(initialData.workoutName ?? "");
  const [gym, setGym] = useState<GymChoice>({ gymId: initialData.gymId ?? null, gymName: initialData.gymName ?? "" });
  const [workoutDate, setWorkoutDate] = useState(
    initialData.workoutDate ? localDayString(new Date(initialData.workoutDate)) : "",
  );

  const [outsideGoal, setOutsideGoal] = useState(!!initialData.outsideGoal);

  // Time handling for completed workouts
  const [startTime, setStartTime] = useState(() => {
    if (initialData.createdAt) {
      return new Date(initialData.createdAt).toTimeString().slice(0, 5);
    }
    return "12:00";
  });

  const [endTime, setEndTime] = useState(() => {
    if (initialData.createdAt) {
      const end = new Date(new Date(initialData.createdAt).getTime() + (initialData.durationSeconds ?? 0) * 1000);
      return end.toTimeString().slice(0, 5);
    }
    return "13:00";
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setWorkoutName(initialData.workoutName ?? "");
      setGym({ gymId: initialData.gymId ?? null, gymName: initialData.gymName ?? "" });
      setOutsideGoal(!!initialData.outsideGoal);
      setWorkoutDate(
        initialData.workoutDate ? localDayString(new Date(initialData.workoutDate)) : "",
      );

      if (initialData.createdAt) {
        setStartTime(new Date(initialData.createdAt).toTimeString().slice(0, 5));
        const end = new Date(new Date(initialData.createdAt).getTime() + (initialData.durationSeconds ?? 0) * 1000);
        setEndTime(end.toTimeString().slice(0, 5));
      }
    }
  }, [isOpen, initialData]);

  const initialTime = (seconds: number) =>
    initialData.createdAt ? new Date(new Date(initialData.createdAt).getTime() + seconds * 1000).toTimeString().slice(0, 5) : null;
  const initialValues = {
    workoutName: initialData.workoutName ?? "",
    gymId: initialData.gymId ?? null,
    gymName: initialData.gymName ?? "",
    workoutDate: initialData.workoutDate ? localDayString(new Date(initialData.workoutDate)) : "",
    startTime: isCompleted ? (initialTime(0) ?? "12:00") : null,
    endTime: isCompleted ? (initialTime(initialData.durationSeconds ?? 0) ?? "13:00") : null,
    outsideGoal: !!initialData.outsideGoal,
  };
  const { isDirty: dirty } = useFormDirty(initialValues, !isOpen ? initialValues : {
    workoutName,
    gymId: gym.gymId,
    gymName: gym.gymName,
    workoutDate,
    startTime: isCompleted ? startTime : null,
    endTime: isCompleted ? endTime : null,
    outsideGoal,
  });

  const editedDurationSeconds = isCompleted ? calculateDurationSeconds(startTime, endTime) : null;

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const payload: {
        workoutName?: string;
        gymName?: string;
    gymId?: string | null;
        workoutDate: string;
        durationSeconds?: number;
        outsideGoal?: boolean;
      } = {
        // Emptied fields are sent as "" so the server clears them (as the app does, D-23).
        workoutName: workoutName.trim(),
        ...gym,
        workoutDate: workoutDate ? movedWorkoutDate(initialData.workoutDate, parseDay(workoutDate)) : initialData.workoutDate,
      };

      // Only a time the person changed: another edit must not invent or round the duration.
      if (editedDurationSeconds !== null && (startTime !== initialValues.startTime || endTime !== initialValues.endTime)) {
        payload.durationSeconds = editedDurationSeconds;
      }

      if (outsideGoal !== initialValues.outsideGoal) payload.outsideGoal = outsideGoal;

      await onSave(payload);
      onClose();
    } catch {
      showToast("Nie udało się zapisać zmian");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      dirty={!saving && dirty}
      onSave={() => void handleSave()}
      title="Szczegóły treningu"
      subtitle={isCompleted ? "Zakończony trening" : "Trening w toku"}
      maxWidth="md"
    >
      <form onSubmit={handleSave} className="flex flex-col gap-3.5">
        <FormField label="Nazwa treningu" className="mb-0">
          <input
            type="text"
            value={workoutName}
            onChange={(e) => setWorkoutName(e.target.value)}
            placeholder="Nazwa treningu"
            style={inputStyle}
          />
        </FormField>

        <GymField value={gym} onChange={setGym} />

        <div className="min-w-0">
          <FormField label="Data treningu" className="mb-0 min-w-0">
            <input
              type="date"
              value={workoutDate}
              onChange={(e) => setWorkoutDate(e.target.value)}
              max={localDayString(new Date())}
              style={inputStyle}
            />
          </FormField>
        </div>

        {/* Time range (only for completed workouts) */}
        {isCompleted && (
          <div className="pt-3 border-t" style={{ borderColor: "var(--gg-border)" }}>
            <label className="block text-label font-bold mb-2" style={{ color: "var(--gg-text-muted)" }}>
              Czas treningu
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
              <div className="min-w-0">
                <label className="block text-label font-medium mb-1" style={{ color: "var(--gg-text-muted)" }}>Rozpoczęcie</label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div className="min-w-0">
                <label className="block text-label font-medium mb-1" style={{ color: "var(--gg-text-muted)" }}>Zakończenie</label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
            {editedDurationSeconds !== null && (
              <p className="text-[12px] mt-2 font-bold num-tabular" style={{ color: "var(--gg-a2)" }}>
                Czas całkowity: {fmtDuration(editedDurationSeconds)}
              </p>
            )}
          </div>
        )}

        <Switch
          checked={!outsideGoal}
          onChange={(on) => setOutsideGoal(!on)}
          label="Licz do celu tygodnia"
          description={outsideGoal ? "Ten trening nie zalicza tygodnia. W statystykach zostaje." : "Ten trening zalicza tydzień."}
        />

        {/* Actions */}
        <div className="flex gap-2.5 mt-3 pt-3 border-t" style={{ borderColor: "var(--gg-border)" }}>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
          >
            Anuluj
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={saving}
            disabled={!dirty}
            loadingText="Zapisywanie…"
            fullWidth
          >
            Zapisz zmiany
          </Button>
        </div>
      </form>
    </Modal>
  );
});
