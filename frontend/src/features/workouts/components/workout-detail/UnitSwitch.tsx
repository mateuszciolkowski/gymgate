import type { WeightUnit } from "@/utils/weightUnit";

const UNITS: { id: WeightUnit; name: string }[] = [
  { id: "kg", name: "Kilogramy" },
  { id: "lb", name: "Funty" },
];

/** "kg | lb" of the machine in use (ADR 085) or of the statistics (ADR 086). */
export function UnitSwitch({ unit, onChange, label = "Jednostka ciężaru" }: { unit: WeightUnit; onChange: (unit: WeightUnit) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="gg-tabs gg-tabs-quiet flex">
      {UNITS.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-label={name}
          aria-pressed={unit === id}
          onClick={() => unit !== id && onChange(id)}
          className="gg-tab hit-44 w-12 h-9 text-[13px] font-bold cursor-pointer transition-all"
        >
          {id}
        </button>
      ))}
    </div>
  );
}
