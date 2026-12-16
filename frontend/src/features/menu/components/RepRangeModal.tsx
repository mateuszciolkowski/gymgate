import { useState, type FormEvent } from "react";
import { Button, Modal } from "@/components/ui";
import { isValidRepRange, MAX_REPS_SETTING, type RepRange } from "@/utils/progression";

interface RepRangeModalProps {
  initial: RepRange;
  /** Default of the exercise's kind; "Domyślny" goes back to it. */
  fallback: RepRange & { compound: boolean };
  /** null = use the default again. */
  onSave: (range: RepRange | null) => void;
  onClose: () => void;
}

const inputStyle = {
  background: "var(--gg-surface2)",
  border: "1px solid var(--gg-border-med)",
  color: "var(--gg-text)",
};

/** "Zakres powtórzeń" of one exercise (#137; app RepRangeModal): the assistant suggests within it. */
export function RepRangeModal({ initial, fallback, onSave, onClose }: RepRangeModalProps) {
  const [repMin, setRepMin] = useState(String(initial.repMin));
  const [repMax, setRepMax] = useState(String(initial.repMax));
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = { repMin: Number(repMin), repMax: Number(repMax) };
    if (!isValidRepRange(next)) {
      setError(`Podaj zakres od 1 do ${MAX_REPS_SETTING}, dolna granica nie większa niż górna`);
      return;
    }
    onSave(next.repMin === fallback.repMin && next.repMax === fallback.repMax ? null : next);
  };

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex-1 flex flex-col gap-1.5 text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
      {label}
      <input
        type="number"
        min={1}
        max={MAX_REPS_SETTING}
        value={value}
        aria-invalid={!!error}
        onChange={(e) => {
          set(e.target.value);
          setError(null);
        }}
        className="w-full px-3 py-2 rounded-xl text-[16px] outline-none text-center"
        style={inputStyle}
      />
    </label>
  );

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={repMin !== String(initial.repMin) || repMax !== String(initial.repMax)}
      title="Zakres powtórzeń"
      subtitle="W nim asystent podpowiada ciężar i powtórzenia"
      maxWidth="md"
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          Domyślnie {fallback.compound ? "ćwiczenie wielostawowe" : "ćwiczenie izolowane"}: {fallback.repMin}–{fallback.repMax} powt.
        </p>
        <div className="flex items-end gap-3">
          {field("Od (powt.)", repMin, setRepMin)}
          {field("Do (powt.)", repMax, setRepMax)}
        </div>
        {error && (
          <p role="alert" className="text-[13px]" style={{ color: "var(--gg-error)" }}>
            {error}
          </p>
        )}
        <div className="flex gap-2.5">
          <Button type="button" variant="secondary" fullWidth onClick={() => onSave(null)}>
            Domyślny
          </Button>
          <Button type="submit" fullWidth>
            Zapisz
          </Button>
        </div>
      </form>
    </Modal>
  );
}
