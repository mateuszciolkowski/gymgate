import { useState, type FormEvent } from "react";
import { Button, Modal } from "@/components/ui";
import { isValidProgressionSettings, MAX_REPS_SETTING, type CountedSets, type ProgressionSettings } from "@/utils/progression";

interface ProgressionSettingsModalProps {
  initial: ProgressionSettings;
  onSave: (settings: ProgressionSettings) => void;
  onClose: () => void;
}

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];

const inputStyle = {
  background: "var(--gg-surface2)",
  border: "1px solid var(--gg-border-med)",
  color: "var(--gg-text)",
};

/** "Sugestie progresu": rep range and which sets count (ADR 011). */
export function ProgressionSettingsModal({ initial, onSave, onClose }: ProgressionSettingsModalProps) {
  const [repMin, setRepMin] = useState(String(initial.repMin));
  const [repMax, setRepMax] = useState(String(initial.repMax));
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = { repMin: Number(repMin), repMax: Number(repMax), countedSets };
    if (!isValidProgressionSettings(next)) {
      setError(`Podaj zakres od 1 do ${MAX_REPS_SETTING}, dolna granica nie większa niż górna`);
      return;
    }
    onSave(next);
  };

  return (
    <Modal isOpen onClose={onClose} title="Sugestie progresu" subtitle="Podpowiedź przy dodawaniu serii" maxWidth="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          Gdy wszystkie liczone serie dojdą do górnej granicy, sugerujemy +2,5 kg i dolną granicę powtórzeń. W przeciwnym razie ten sam ciężar i jedno powtórzenie więcej.
        </p>
        <div className="flex items-end gap-3">
          <label className="flex-1 flex flex-col gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
            Od (powt.)
            <input type="number" min={1} max={MAX_REPS_SETTING} value={repMin} onChange={(e) => setRepMin(e.target.value)} className="w-full px-3 py-2 rounded-xl text-[16px] outline-none text-center" style={inputStyle} />
          </label>
          <label className="flex-1 flex flex-col gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
            Do (powt.)
            <input type="number" min={1} max={MAX_REPS_SETTING} value={repMax} onChange={(e) => setRepMax(e.target.value)} className="w-full px-3 py-2 rounded-xl text-[16px] outline-none text-center" style={inputStyle} />
          </label>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
            Liczone serie
          </span>
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {COUNTED.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={countedSets === o.value}
                onClick={() => setCountedSets(o.value)}
                className="flex-1 px-2.5 py-1.5 text-[12px] font-bold border-none cursor-pointer rounded-md transition-all"
                style={{
                  background: countedSets === o.value ? "var(--gg-a1)" : "transparent",
                  color: countedSets === o.value ? "#fff" : "var(--gg-text-muted)",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <span className="text-[11px]" style={{ color: "var(--gg-text-muted)" }}>
            „Największy ciężar” pomija lżejsze serie, np. rozgrzewkę.
          </span>
        </div>
        {error && (
          <p role="alert" className="text-[13px]" style={{ color: "var(--gg-error)" }}>
            {error}
          </p>
        )}
        <Button type="submit" fullWidth>
          Zapisz
        </Button>
      </form>
    </Modal>
  );
}
