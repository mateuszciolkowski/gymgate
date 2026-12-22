import { useState, type FormEvent } from "react";
import { Button, Modal, Switch } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type CountedSets, type ProgressionRange, type ProgressionSettings } from "@/utils/progression";

interface ProgressionSettingsModalProps {
  initial: ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">;
  onSave: (settings: ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">) => void;
  onClose: () => void;
}

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];

const SET_CHOICES = [2, 3, 4, 5];

function Describe({ text }: { text: string }) {
  return <p className="text-[12px] m-0 leading-snug" style={{ color: "var(--gg-text-sub)" }}>{text}</p>;
}

/** "Ustawienia sugestii": the rep range, which sets count and the extra set (ADR 020). */
export function ProgressionSettingsModal({ initial, onSave, onClose }: ProgressionSettingsModalProps) {
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [extraSets, setExtraSets] = useState(initial.extraSets);
  const [defaultSets, setDefaultSets] = useState(initial.defaultSets);
  const [commonRange, setCommonRange] = useState(initial.commonRange);
  const { isDirty } = useFormDirty(
    { countedSets: initial.countedSets, extraSets: initial.extraSets, defaultSets: initial.defaultSets, commonRange: initial.commonRange },
    { countedSets, extraSets, defaultSets, commonRange },
  );
  // A stored count outside the chips (e.g. 6) stays visible and selected.
  const setChoices = SET_CHOICES.includes(initial.defaultSets) ? SET_CHOICES : [...SET_CHOICES, initial.defaultSets].sort((a, b) => a - b);

  // A stored range outside the chips stays visible and selected.
  const rangeChoices = COMMON_RANGES.some((r) => rangeLabel(r) === rangeLabel(initial.commonRange)) ? COMMON_RANGES : [...COMMON_RANGES, initial.commonRange];

  const describe = (key: Parameters<typeof progressionSettingDescription>[0]) =>
    progressionSettingDescription(key, { countedSets, commonRange });

  // `repMin`/`repMax` are the old device-wide range (before #137): kept as stored, not read; `commonRange` replaced it.
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, extraSets, defaultSets, commonRange });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={isDirty}
      onSave={() => submit()}
      title="Ustawienia sugestii" subtitle="Dołożysz, gdy dwa razy z rzędu trafisz w górę zakresu" maxWidth="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
            Zakres powtórzeń
          </span>
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {rangeChoices.map((r) => (
              <button
                key={rangeLabel(r)}
                type="button"
                data-testid={`common-range-${r ? rangeLabel(r) : "exercise"}`}
                aria-pressed={rangeLabel(commonRange) === rangeLabel(r)}
                onClick={() => setCommonRange(r)}
                className="flex-auto px-2 py-1.5 text-[12px] font-bold border-none cursor-pointer rounded-lg transition-all whitespace-nowrap"
                style={{
                  background: rangeLabel(commonRange) === rangeLabel(r) ? "var(--gg-a1)" : "transparent",
                  color: rangeLabel(commonRange) === rangeLabel(r) ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                }}
              >
                {rangeLabel(r)}
              </button>
            ))}
          </div>
          <div data-testid="desc-commonRange">
            <Describe text={describe("commonRange")} />
          </div>
        </div>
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
            <Describe text={describe("countedSets")} />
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
            <Describe text={describe("defaultSets")} />
          </div>
        </div>
        <Switch
          checked={extraSets}
          onChange={setExtraSets}
          label="Dodatkowa seria"
          description={describe("extraSets")}
        />
        <Button type="submit" fullWidth disabled={!isDirty}>
          Zapisz
        </Button>
      </form>
    </Modal>
  );
}
