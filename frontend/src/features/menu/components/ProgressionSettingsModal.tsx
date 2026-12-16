import { useState, type FormEvent } from "react";
import { Button, Modal, Switch } from "@/components/ui";
import type { CountedSets, ProgressionRange } from "@/utils/progression";

interface ProgressionSettingsModalProps {
  initial: ProgressionRange;
  onSave: (settings: ProgressionRange) => void;
  onClose: () => void;
}

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];

/** "Ustawienia sugestii": which sets count and the extra set (ADR 020). */
export function ProgressionSettingsModal({ initial, onSave, onClose }: ProgressionSettingsModalProps) {
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [extraSets, setExtraSets] = useState(initial.extraSets);

  // The range is per exercise now (#137); the stored device-wide one is kept as it was.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, extraSets });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={countedSets !== initial.countedSets || extraSets !== initial.extraSets}
      title="Ustawienia sugestii" subtitle="Kiedy dołożyć, a kiedy trzymać poziom" maxWidth="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          Podpowiedź pojawia się tylko wtedy, gdy warto dołożyć. Ciężar: gdy dwa razy z rzędu dojdziesz do górnej granicy we wszystkich liczonych seriach albo raz ją przekroczysz. Serię lub powtórzenie: gdy wynik stoi w miejscu. Po co najmniej 10 dniach bez treningu nic nie dokładaj. Poza tym trzymaj ten sam poziom.
        </p>
        <p className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          Zakres powtórzeń ma każde ćwiczenie osobno: wolny ciężar i maszyny na talerze 6–8, maszyny na stosie i wyciąg 8–12, masa ciała: wielostawowe 6–8, pozostałe 8–12. Zmienisz go w szczegółach ćwiczenia.
        </p>
        <div className="flex flex-col gap-1.5">
          <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
            Liczone serie
          </span>
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {COUNTED.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={countedSets === o.value}
                onClick={() => setCountedSets(o.value)}
                className="flex-1 px-2.5 py-1.5 text-[12px] font-bold border-none cursor-pointer rounded-lg transition-all"
                style={{
                  background: countedSets === o.value ? "var(--gg-a1)" : "transparent",
                  color: countedSets === o.value ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <span className="text-label" style={{ color: "var(--gg-text-muted)" }}>
            „Największy ciężar” pomija lżejsze serie, np. rozgrzewkę.
          </span>
        </div>
        <Switch
          checked={extraSets}
          onChange={setExtraSets}
          label="Proponuj dodatkową serię"
          description="Gdy wynik stoi w miejscu. Wyłączone: tylko ciężar i powtórzenia."
        />
        <Button type="submit" fullWidth>
          Zapisz
        </Button>
      </form>
    </Modal>
  );
}
