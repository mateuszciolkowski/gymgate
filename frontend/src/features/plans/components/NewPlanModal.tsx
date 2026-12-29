import { useState } from "react";
import { Button, FormField, Modal, TextField } from "@/components/ui";
import type { WorkoutPlan } from "@/types";
import { newProgramError } from "@/utils/planDays";

/** "+ Nowy plan" (ADR 070): only the plan's name; its days are added on "Edytuj plan". */
export function NewPlanModal({ title = "Nowy plan", own, onCreate, onClose }: { title?: string; own: WorkoutPlan[]; onCreate: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal isOpen onClose={onClose} title={title} maxWidth="sm">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const invalid = newProgramError(name, own);
          if (invalid) return setError(invalid);
          onCreate(name.trim());
        }}
      >
        <FormField label="Nazwa planu" error={error}>
          <TextField
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="np. FBW"
            maxLength={60}
            aria-label="Nazwa planu"
            autoFocus
          />
        </FormField>
        <Button type="submit" fullWidth>Utwórz</Button>
      </form>
    </Modal>
  );
}
