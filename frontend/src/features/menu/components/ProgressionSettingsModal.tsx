import { useState, type FormEvent } from "react";
import { Button, Modal, Switch } from "@/components/ui";
import { useFormDirty } from "@/hooks/useFormDirty";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type CountedSets, type Pace, type ProgressionRange, type ProgressionSettings } from "@/utils/progression";

interface ProgressionSettingsModalProps {
  initial: ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">;
  onSave: (settings: ProgressionRange & Pick<ProgressionSettings, "defaultSets" | "commonRange">) => void;
  onClose: () => void;
}

const COUNTED: Array<{ value: CountedSets; label: string }> = [
  { value: "heaviest", label: "Największy ciężar" },
  { value: "all", label: "Wszystkie serie" },
];

const PACES: Array<{ value: Pace; label: string }> = [
  { value: "sure", label: "Tylko pewne" },
  { value: "often", label: "Częściej" },
];

/** The kinds of suggestions, each with its own switch (ADR 114). */
const KINDS = [
  { key: "addWeight", label: "Większy ciężar" },
  { key: "addReps", label: "Więcej powtórzeń" },
  { key: "extraSets", label: "Dodatkowa seria" },
  { key: "lighter", label: "Powrót i lżejszy start" },
] as const;

const SET_CHOICES = [2, 3, 4, 5];

function Describe({ text }: { text: string }) {
  return <p className="text-[12px] m-0 leading-snug" style={{ color: "var(--gg-text-sub)" }}>{text}</p>;
}

/** "Zasady podpowiedzi": how sure a suggestion must be, its kinds, the rep range and which sets count (ADR 020, 114). */
export function ProgressionSettingsModal({ initial, onSave, onClose }: ProgressionSettingsModalProps) {
  const [countedSets, setCountedSets] = useState<CountedSets>(initial.countedSets);
  const [pace, setPace] = useState<Pace>(initial.pace);
  const [kinds, setKinds] = useState({ addWeight: initial.addWeight, addReps: initial.addReps, extraSets: initial.extraSets, lighter: initial.lighter });
  const [defaultSets, setDefaultSets] = useState(initial.defaultSets);
  const [commonRange, setCommonRange] = useState(initial.commonRange);
  const { isDirty } = useFormDirty(
    { countedSets: initial.countedSets, pace: initial.pace, addWeight: initial.addWeight, addReps: initial.addReps, extraSets: initial.extraSets, lighter: initial.lighter, defaultSets: initial.defaultSets, commonRange: initial.commonRange },
    { countedSets, pace, ...kinds, defaultSets, commonRange },
  );
  // A stored count outside the chips (e.g. 6) stays visible and selected.
  const setChoices = SET_CHOICES.includes(initial.defaultSets) ? SET_CHOICES : [...SET_CHOICES, initial.defaultSets].sort((a, b) => a - b);

  // A stored range outside the chips stays visible and selected.
  const rangeChoices = COMMON_RANGES.some((r) => rangeLabel(r) === rangeLabel(initial.commonRange)) ? COMMON_RANGES : [...COMMON_RANGES, initial.commonRange];

  const describe = (key: Parameters<typeof progressionSettingDescription>[0]) =>
    progressionSettingDescription(key, { countedSets, commonRange, pace });

  // `repMin`/`repMax` are the old device-wide range (before #137): kept as stored, not read; `commonRange` replaced it.
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    onSave({ repMin: initial.repMin, repMax: initial.repMax, countedSets, pace, ...kinds, defaultSets, commonRange });
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={isDirty}
      onSave={() => submit()}
      title="Zasady podpowiedzi" subtitle="Gdy wynik nie jest jasny, nic nie podpowiadamy" maxWidth="md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
            Kiedy podpowiadać
          </span>
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {PACES.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={pace === o.value}
                onClick={() => setPace(o.value)}
                className="flex-1 px-2.5 py-1.5 text-[12px] font-bold border-none cursor-pointer rounded-lg transition-all"
                style={{
                  background: pace === o.value ? "var(--gg-a1)" : "transparent",
                  color: pace === o.value ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div data-testid="desc-pace">
            <Describe text={describe("pace")} />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <span className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
            Co podpowiadać
          </span>
          {KINDS.map(({ key, label }) => (
            <Switch key={key} checked={kinds[key]} onChange={(on) => setKinds({ ...kinds, [key]: on })} label={label} description={describe(key)} />
          ))}
        </div>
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
            Które serie liczyć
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
            Ile serii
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
        <Button type="submit" fullWidth disabled={!isDirty}>
          Zapisz
        </Button>
      </form>
    </Modal>
  );
}
