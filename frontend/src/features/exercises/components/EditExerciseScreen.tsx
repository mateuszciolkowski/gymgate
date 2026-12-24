import { memo, useState } from 'react'
import type { Exercise } from "@/types"
import { Button, ConfirmModal, FormField, IconButton, TextField } from "@/components/ui"
import { exerciseMuscles, exercisePrimaryMuscles } from "@/utils/muscles"
import { musclePayload } from "../musclePick"
import { ExerciseMuscleFields } from "./ExerciseMuscleFields"
import { deleteMessage } from "../exerciseDelete"
import { useFormDirty } from "@/hooks/useFormDirty"
import { ThemedIcon } from "@/components/icons/ThemedIcon"

interface EditExerciseScreenProps {
  exercise: Exercise
  onBack: () => void
  /** Deletes the exercise after the confirm (the list has no bin). */
  onDelete?: () => Promise<void>
  /** Workouts and plans on the device that the delete takes the exercise out of; shown in the confirm. */
  deleteImpact?: { workouts: number; plans: number }
  onUpdate: (id: string, data: { name?: string; muscleGroups?: string[]; primaryMuscleGroups?: string[]; muscles?: string[]; primaryMuscles?: string[]; equipment?: string | null; compound?: boolean | null; description?: string }) => Promise<void>
}

const fieldStyle: React.CSSProperties = {
  width: "100%",
  padding: "13px 14px",
  borderRadius: "var(--gg-radius-md)",
  fontSize: 14,
  color: "var(--gg-text)",
  background: "var(--gg-surface)",
  border: "1.5px solid var(--gg-border)",
  outline: "none",
  fontFamily: "'DM Sans', sans-serif",
  boxShadow: "var(--gg-shadow)",
}

export const EditExerciseScreen = memo(function EditExerciseScreen({
  exercise,
  onBack,
  onDelete,
  deleteImpact = { workouts: 0, plans: 0 },
  onUpdate
}: EditExerciseScreenProps) {
  const [name, setName] = useState(exercise.name)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [main, setMain] = useState<string[]>(() => exercisePrimaryMuscles(exercise))
  const [secondary, setSecondary] = useState<string[]>(() => { const primary = exercisePrimaryMuscles(exercise); return exerciseMuscles(exercise).filter((m) => !primary.includes(m)) })
  const [compound, setCompound] = useState<boolean | null>(exercise.compound ?? null)
  const [equipment, setEquipment] = useState<string | null>(exercise.equipment ?? null)
  const [description, setDescription] = useState(exercise.description || '')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // What the form opened with; the form is dirty only while it differs from this.
  const [initialForm] = useState(() => ({ name, main, secondary, compound, equipment, description }))
  const { isDirty, markSaved } = useFormDirty(initialForm, { name, main, secondary, compound, equipment, description }, () => handleSubmit())

  const handleSubmit = async (e?: React.FormEvent): Promise<boolean> => {
    e?.preventDefault()
    if (!name.trim()) {
      setError('Nazwa ćwiczenia jest wymagana')
      return false
    }
    if (main.length === 0) {
      setError('Wybierz co najmniej jeden główny mięsień')
      return false
    }
    try {
      setIsSubmitting(true)
      setError(null)
      await onUpdate(exercise.id, {
        name: name.trim(),
        ...musclePayload([...main, ...secondary], main, equipment),
        compound,
        // "" clears the description on the server (as the app does, D-23)
        description: description.trim()
      })
      markSaved()
      onBack()
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd aktualizacji ćwiczenia')
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="px-5 pt-5 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <IconButton label="Wróć" size={38} onClick={onBack}>
          <ThemedIcon id="chevronLeft" size={18} style={{ color: "var(--gg-text)" }}>
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6"/>
            </svg>
          </ThemedIcon>
        </IconButton>
        <div>
          <h2
            className="font-barlow font-black"
            style={{ fontSize: 26, letterSpacing: "-0.02em", color: "var(--gg-text)", margin: 0, lineHeight: 1 }}
          >
            Edytuj ćwiczenie
          </h2>
          <p className="text-[12px] mt-0.5 m-0" style={{ color: "var(--gg-text-muted)" }}>
            {exercise.name}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormField label="Nazwa ćwiczenia" className="mb-0">
          <TextField
            value={name}
            onChange={e => setName(e.target.value)}
            disabled={isSubmitting}
            style={fieldStyle}
          />
        </FormField>

        <ExerciseMuscleFields
          equipment={equipment}
          onEquipment={setEquipment}
          compound={compound}
          onCompound={setCompound}
          main={main}
          onMain={setMain}
          secondary={secondary}
          onSecondary={setSecondary}
          disabled={isSubmitting}
        />

        <FormField label="Opis" optional className="mb-0">
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={3}
            placeholder="Dodaj opis ćwiczenia..."
            disabled={isSubmitting}
            style={{ ...fieldStyle, resize: "none" }}
          />
        </FormField>

        {error && (
          <div
            className="rounded-[12px] text-[13px]"
            style={{ padding: "12px 14px", background: "rgba(239,68,68,0.08)", border: "1.5px solid rgba(239,68,68,0.25)", color: "var(--gg-error)" }}
          >
            {error}
          </div>
        )}

        <div className="pt-2 pb-6">
          <Button
            type="submit"
            size="lg"
            variant="primary"
            loading={isSubmitting}
            disabled={!isDirty}
            loadingText="Zapisywanie..."
            fullWidth
          >
            Zapisz zmiany
          </Button>
          {onDelete && (
            <Button type="button" size="lg" variant="danger" fullWidth disabled={isSubmitting} onClick={() => setConfirmDelete(true)} className="mt-2">
              Usuń ćwiczenie
            </Button>
          )}
        </div>
      </form>
      <ConfirmModal
        title="Usunąć ćwiczenie?"
        message={confirmDelete ? deleteMessage(exercise.name, deleteImpact) : null}
        confirmLabel="Usuń"
        onConfirm={() => { setConfirmDelete(false); void onDelete?.() }}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  )
})
