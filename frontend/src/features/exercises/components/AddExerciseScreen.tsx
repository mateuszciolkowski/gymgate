import { memo, useState } from 'react'
import { useAuth } from "@/contexts/AuthContext"
import { Switch, Button, FormField, IconButton, TextField } from "@/components/ui"
import { musclePayload } from "../musclePick"
import { ExerciseMuscleFields } from "./ExerciseMuscleFields"
import { useFormDirty } from "@/hooks/useFormDirty"
import { ThemedIcon } from "@/components/icons/ThemedIcon"

interface AddExerciseScreenProps {
  isAdmin?: boolean;
  /** Opened to add an exercise for everybody (ADR 132): no switch to choose it. */
  forAll?: boolean;
  onBack: () => void;
  onAddExercise: (exercise: { name: string; muscleGroups: string[]; primaryMuscleGroups?: string[]; muscles?: string[]; primaryMuscles?: string[]; equipment?: string | null; compound?: boolean | null; description?: string; isGlobal?: boolean }) => Promise<void>;
}

const EMPTY_FORM = { name: '', main: [], secondary: [], compound: null, equipment: null, description: '', isGlobal: false }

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

export const AddExerciseScreen = memo(function AddExerciseScreen({
  isAdmin: propIsAdmin,
  forAll = false,
  onBack,
  onAddExercise,
}: AddExerciseScreenProps) {
  const { user } = useAuth()
  const isAdmin = propIsAdmin ?? !!user?.isAdmin
  const [name, setName] = useState('')
  const [main, setMain] = useState<string[]>([])
  const [secondary, setSecondary] = useState<string[]>([])
  const [compound, setCompound] = useState<boolean | null>(null)
  const [equipment, setEquipment] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [isGlobal, setIsGlobal] = useState(forAll)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { isDirty, markSaved } = useFormDirty({ ...EMPTY_FORM, isGlobal: forAll }, { name, main, secondary, compound, equipment, description, isGlobal }, () => handleSubmit())

  const handleSubmit = async (e?: React.FormEvent): Promise<boolean> => {
    e?.preventDefault()

    if (!name.trim()) {
      setError('Wpisz nazwę ćwiczenia')
      return false
    }

    if (main.length === 0) {
      setError('Wybierz co najmniej jeden główny mięsień')
      return false
    }

    try {
      setIsSubmitting(true)
      setError(null)
      await onAddExercise({
        name: name.trim(),
        ...musclePayload([...main, ...secondary], main, equipment),
        compound,
        description: description.trim() || undefined,
        isGlobal: isAdmin ? isGlobal : undefined,
      })
      markSaved()
      onBack()
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się dodać ćwiczenia')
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
            style={{ fontSize: 28, letterSpacing: "-0.02em", color: "var(--gg-text)", margin: 0, lineHeight: 1 }}
          >
            Nowe ćwiczenie
          </h2>
          <p className="text-[12px] mt-0.5 m-0" style={{ color: "var(--gg-text-muted)" }}>
            {forAll ? "Zobaczą je wszyscy" : "Dodaj własne ćwiczenie"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormField label="Nazwa ćwiczenia" className="mb-0">
          <TextField
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="np. Wyciskanie sztangi"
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
          short
        >
          <FormField label="Opis" optional className="mb-0">
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
              placeholder="Np. jak ustawić ławkę"
              disabled={isSubmitting}
              style={{ ...fieldStyle, resize: "none" }}
            />
          </FormField>

          {isAdmin && !forAll && (
            <Switch
              checked={isGlobal}
              onChange={setIsGlobal}
              disabled={isSubmitting}
              variant="admin"
              badge="ADMIN"
              label="Globalne ćwiczenie"
              description="Widoczne dla wszystkich użytkowników aplikacji"
              icon={
                <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={isGlobal ? "var(--gg-a2)" : "var(--gg-text-muted)"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="2" y1="12" x2="22" y2="12"/>
                  <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>
                </svg>
              }
            />
          )}
        </ExerciseMuscleFields>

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
            loadingText="Dodawanie…"
            fullWidth
          >
            Dodaj ćwiczenie
          </Button>
        </div>
      </form>
    </div>
  )
})
