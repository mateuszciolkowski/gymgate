import { memo, useState } from 'react'
import type { Exercise } from "@/types"
import { Button, ConfirmModal, FormField, IconButton, TextField } from "@/components/ui"
import { exerciseMuscles, exercisePrimaryMuscles } from "@/utils/muscles"
import { musclePayload } from "../musclePick"
import { ExerciseMuscleFields } from "./ExerciseMuscleFields"
import { deleteMessage } from "../exerciseDelete"

interface EditExerciseScreenProps {
  exercise: Exercise
  onBack: () => void
  /** Deletes the exercise after the confirm (the list has no bin). */
  onDelete?: () => Promise<void>
  /** Workouts and plans on the device that the delete takes the exercise out of; shown in the confirm. */
  deleteImpact?: { workouts: number; plans: number }
  onUpdate: (id: string, data: { name?: string; muscleGroups?: string[]; primaryMuscleGroups?: string[]; muscles?: string[]; primaryMuscles?: string[]; equipment?: string | null; description?: string }) => Promise<void>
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
  const [muscles, setMuscles] = useState<string[]>(() => exerciseMuscles(exercise))
  const [primary, setPrimary] = useState<string[]>(() => exercisePrimaryMuscles(exercise))
  const [equipment, setEquipment] = useState<string | null>(exercise.equipment ?? null)
  const [description, setDescription] = useState(exercise.description || '')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || muscles.length === 0) {
      setError('Wypełnij nazwę i wybierz przynajmniej jedną grupę mięśniową')
      return
    }
    try {
      setIsSubmitting(true)
      setError(null)
      await onUpdate(exercise.id, {
        name: name.trim(),
        ...musclePayload(muscles, primary, equipment),
        // "" clears the description on the server (as the app does, D-23)
        description: description.trim()
      })
      onBack()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd aktualizacji ćwiczenia')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="px-5 pt-5 screen-enter">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <IconButton label="Wróć" size={38} onClick={onBack}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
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
          muscles={muscles}
          onMuscles={setMuscles}
          primary={primary}
          onPrimary={setPrimary}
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
