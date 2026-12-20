import { useState, type FormEvent } from "react";
import { Button, Modal, Switch } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { progressionSettingDescription, type CountedSets, type SettingDescription, type ProgressionRange, type ProgressionSettings } from "@/utils/progression";

interface ProgressionSettingsModalProps {
  initial: ProgressionRange & Pick<ProgressionSettings, "defaultSets">;
  onSave: (settings: ProgressionRange & Pick<ProgressionSettings, "defaultSets">) => void;
  onClose: () => void;
}

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];

const SET_CHOICES = [2, 3, 4, 5];

/** "Ustawienia sugestii": which sets count and the extra set (ADR 020). */
/** Summary in normal secondary text, the example (and an optional note) below it, smaller and muted. */
function Describe({ d, note }: { d: SettingDescription; note?: string }) {
  return (
    <>
      <p className="text-[12px] m-0 leading-snug" style={{ color: "var(--gg-text-sub)" }}>{d.summary}</p>
      {d.example && <p className="text-label m-0 mt-0.5 leading-snug opacity-80" style={{ color: "var(--gg-text-muted)" }}>{d.example}</p>}
      {note && <p className="text-label m-0 mt-0.5 leading-snug opacity-80" style={{ color: "var(--gg-text-muted)" }}>{note}</p>}
    </>
  );
}

export function ProgressionSettingsModal({ initial, onSave, onClose }: ProgressionSettingsModalProps) {
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [extraSets, setExtraSets] = useState(initial.extraSets);
  const [defaultSets, setDefaultSets] = useState(initial.defaultSets);
  const { isDirty } = useFormDirty(
    { countedSets: initial.countedSets, extraSets: initial.extraSets, defaultSets: initial.defaultSets },
    { countedSets, extraSets, defaultSets },
  );
  // A stored count outside the chips (e.g. 6) stays visible and selected.
  const setChoices = SET_CHOICES.includes(initial.defaultSets) ? SET_CHOICES : [...SET_CHOICES, initial.defaultSets].sort((a, b) => a - b);

  const describe = (key: Parameters<typeof progressionSettingDescription>[0]) =>
    progressionSettingDescription(key, { enabled: true, useBodyWeight: true, countedSets, defaultSets, extraSets });

  // The range is per exercise now (#137); the stored device-wide one is kept as it was.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, extraSets, defaultSets });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={isDirty}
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
          <div data-testid="desc-countedSets">
            <Describe d={describe("countedSets")} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
            Domyślna liczba serii
          </span>
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {setChoices.map((n) => (
              <button
                key={n}
                type="button"
                data-testid={`default-sets-${n}`}
                aria-pressed={defaultSets === n}
                onClick={() => setDefaultSets(n)}
                className="flex-1 px-2.5 py-1.5 text-[12px] font-bold border-none cursor-pointer rounded-lg transition-all"
                style={{
                  background: defaultSets === n ? "var(--gg-a1)" : "transparent",
                  color: defaultSets === n ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <div data-testid="desc-defaultSets">
            <Describe d={describe("defaultSets")} note="Możesz to zmienić przy każdym ćwiczeniu." />
          </div>
        </div>
        <Switch
          checked={extraSets}
          onChange={setExtraSets}
          label="Proponuj dodatkową serię"
          description={describe("extraSets").summary}
          example={describe("extraSets").example}
        />
        <Button type="submit" fullWidth disabled={!isDirty}>
          Zapisz
        </Button>
      </form>
    </Modal>
  );
}
