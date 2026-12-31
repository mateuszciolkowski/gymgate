import { useEffect, useState } from "react";
import { FilterChip, TextField } from "@/components/ui";
import { loadBrandMachines, useGymMachines } from "@/utils/gymMachines";
import { brandIdeas, brandMatches, brandName, stationOf, type ReadyMachine, type StationExercise } from "@/utils/myMachines";
import { ReadyList } from "./ReadyMachines";

/** How long the user stops typing before the machines of that brand are looked for. */
const TYPED_MS = 400;

interface BrandFieldProps {
  gymId: string;
  exercise: StationExercise;
  value: string;
  onChange: (brand: string) => void;
  /** Brands met so far, those of this gym first. */
  used: readonly string[];
  names: Record<string, string>;
  disabled?: boolean;
  /** One of the machines proposed for the brand is this one. */
  onPick: (machine: ReadyMachine) => void;
}

/** The maker of a machine, optional (ADR 169): brands to tap, then the machines of that brand known from any gym. */
export function BrandField({ gymId, exercise, value, onChange, used, names, disabled, onPick }: BrandFieldProps) {
  const rows = useGymMachines();
  const [found, setFound] = useState<{ brand: string; list: ReadyMachine[] } | null>(null);
  /** Brands to tap appear with the first touch: most people leave the field alone. */
  const [touched, setTouched] = useState(false);
  const brand = brandName(value, used);
  const station = stationOf(exercise);
  useEffect(() => {
    if (brand.length < 2 || !station) return;
    let alive = true;
    const timer = setTimeout(() => void loadBrandMachines(gymId, brand, station).then((list) => alive && setFound({ brand, list }), () => {}), TYPED_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [gymId, brand, station]);
  const matches = found?.brand === brand ? brandMatches(found.list, { gymId, exercise, machines: rows }) : [];
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>
        <span>
          Marka <span className="font-normal" style={{ color: "var(--gg-text-sub)" }}>opcjonalnie</span>
        </span>
        <TextField value={value} maxLength={40} placeholder="np. Technogym" data-testid="machine-brand" onFocus={() => setTouched(true)} onChange={(e) => onChange(e.target.value)} />
      </label>
      {touched && (
        <div className="flex flex-wrap gap-1.5">
          {brandIdeas(value, used).map((b) => <FilterChip key={b} quiet label={b} isActive={false} onClick={() => onChange(b)} />)}
        </div>
      )}
      <ReadyList title="Czy to ta?" machines={matches} names={names} gymId={gymId} disabled={disabled} onPick={onPick} />
    </div>
  );
}
