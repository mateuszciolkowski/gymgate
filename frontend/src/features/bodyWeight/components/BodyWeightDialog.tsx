import { useState } from "react";
import { Button, FormField, Modal, TextField } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { parseBodyWeightInput } from "@/utils/bodyWeight";
import { formatNumber } from "@/utils/numberFormat";

/** "Waga ciała": the kg of one day (ADR 038). Same as the app's BodyWeightDialog. */
export function BodyWeightDialog({ initialKg, onSave, onClose }: { initialKg: number | null; onSave: (kg: number) => void; onClose: () => void }) {
  const initial = initialKg === null ? "" : formatNumber(initialKg, 1);
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const { isDirty } = useFormDirty({ text: initial }, { text });
  const submit = () => {
    const kg = parseBodyWeightInput(text);
    if (kg === null) setError("Podaj wagę od 20 do 400 kg (co 0,1 kg)");
    else onSave(kg);
  };
  return (
    <Modal isOpen onClose={onClose} title="Waga ciała" maxWidth="sm" dirty={isDirty}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FormField error={error} className="mb-5">
          <div className="relative">
            <TextField
              autoFocus
              inputMode="decimal"
              aria-label="Waga w kg"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              className="num-tabular"
              style={{ paddingRight: 44 }}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[14px] font-bold pointer-events-none" style={{ color: "var(--gg-text-muted)" }}>
              kg
            </span>
          </div>
        </FormField>
        <div className="flex gap-2.5">
          <Button type="button" variant="secondary" fullWidth onClick={onClose}>
            Anuluj
          </Button>
          <Button type="submit" fullWidth disabled={!isDirty}>
            Zapisz
          </Button>
        </div>
      </form>
    </Modal>
  );
}
