import { useState, type ReactNode } from "react";
import { Button, FilterChip } from "@/components/ui";
import { EQUIPMENT, muscleLabel, toLegacy } from "@/utils/muscles";
import { exerciseRepRange } from "@/utils/progression";
import { loadProgressionSettings } from "@/utils/progressionStore";
import { MusclePickerModal } from "./MusclePickerModal";

interface ExerciseMuscleFieldsProps {
  equipment: string | null;
  onEquipment: (equipment: string | null) => void;
  /** Multi-joint, single-joint, or null = derived from the muscles (ADR 030). */
  compound: boolean | null;
  onCompound: (compound: boolean | null) => void;
  main: string[];
  onMain: (main: string[]) => void;
  secondary: string[];
  onSecondary: (secondary: string[]) => void;
  disabled?: boolean;
  /** Start with only the main muscles and the equipment; the rest waits under "Więcej" (#483). */
  short?: boolean;
  /** More of the form's fields that belong under "Więcej". */
  children?: ReactNode;
}

const Label = ({ children }: { children: string }) => (
  <p className="text-[12px] font-bold mb-2 m-0" style={{ color: "var(--gg-text-sub)" }}>{children}</p>
);

const KINDS = [
  { value: true, label: "Wielostawowe" },
  { value: false, label: "Izolowane" },
  { value: null, label: "Automatycznie" },
];

interface MuscleBlockProps {
  label: string;
  muscles: string[];
  onChange: (muscles: string[]) => void;
  onAdd: () => void;
  disabled?: boolean;
}

/** Picked muscles as removable chips and a "+ Dodaj" chip that opens the picker. */
function MuscleBlock({ label, muscles, onChange, onAdd, disabled }: MuscleBlockProps) {
  return (
    <div role="group" aria-label={label}>
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {muscles.map((m) => (
          <button
            key={m}
            type="button"
            disabled={disabled}
            aria-label={`Usuń: ${muscleLabel(m)}`}
            onClick={() => onChange(muscles.filter((x) => x !== m))}
            className="min-h-9 px-3 rounded-full border-none cursor-pointer text-[14px] font-medium flex items-center gap-1.5"
            style={{ background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }}
          >
            {muscleLabel(m)}
            <span aria-hidden="true">×</span>
          </button>
        ))}
        <button
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-label={`Dodaj: ${label}`}
          onClick={onAdd}
          className="min-h-9 px-3 rounded-full cursor-pointer text-[14px] font-semibold bg-transparent"
          style={{ border: "1px dashed var(--gg-border-med, var(--gg-border))", color: "var(--gg-a2)" }}
        >
          + Dodaj
        </button>
      </div>
    </div>
  );
}

/** The main muscles and "Sprzęt", then the helper muscles and "Rodzaj ruchu", shared by the add and edit forms (ADR 029, ADR 030). */
export function ExerciseMuscleFields({ equipment, onEquipment, compound, onCompound, main, onMain, secondary, onSecondary, disabled, short = false, children }: ExerciseMuscleFieldsProps) {
  const [more, setMore] = useState(!short);
  const [picking, setPicking] = useState<"main" | "secondary" | null>(null);
  const options = [...EQUIPMENT, { value: null, label: "Nie podano" }];
  const range = exerciseRepRange({ id: "", muscleGroups: toLegacy([...main, ...secondary]), compound, equipment }, loadProgressionSettings());
  // A muscle picked as main leaves the helpers.
  const setMain = (next: string[]) => {
    onMain(next);
    onSecondary(secondary.filter((m) => !next.includes(m)));
  };

  return (
    <>
      <MuscleBlock label="Główne mięśnie" muscles={main} onChange={setMain} onAdd={() => setPicking("main")} disabled={disabled} />
      <div role="group" aria-label="Sprzęt">
        <Label>Sprzęt</Label>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <FilterChip key={o.value ?? "none"} label={o.label} isActive={equipment === o.value} onClick={() => !disabled && onEquipment(o.value)} />
          ))}
        </div>
      </div>

      {more ? (
        <>
          <MuscleBlock label="Pomocnicze mięśnie" muscles={secondary} onChange={onSecondary} onAdd={() => setPicking("secondary")} disabled={disabled} />

          <div role="group" aria-label="Rodzaj ruchu">
            <Label>Rodzaj ruchu</Label>
            <div className="flex gap-1 p-1 rounded-[12px]" style={{ background: "var(--gg-surface2)" }}>
              {KINDS.map((k) => {
                const on = compound === k.value;
                return (
                  <button
                    key={k.label}
                    type="button"
                    aria-pressed={on}
                    disabled={disabled}
                    onClick={() => onCompound(k.value)}
                    className="flex-1 min-h-9 rounded-[10px] text-[13px] font-semibold cursor-pointer border-none"
                    style={{
                      background: on ? "var(--gg-surface)" : "transparent",
                      color: on ? "var(--gg-text)" : "var(--gg-text-muted)",
                      boxShadow: on ? "var(--gg-shadow)" : "none",
                    }}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
            <p data-testid="exercise-kind-hint" className="mt-1.5 m-0 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
              Domyślny zakres: {range.repMin}–{range.repMax}
            </p>
          </div>
          {children}
        </>
      ) : (
        <Button type="button" variant="ghost" className="self-start -ml-4" aria-expanded={false} onClick={() => setMore(true)}>
          Więcej
        </Button>
      )}

      <MusclePickerModal
        isOpen={picking !== null}
        onClose={() => setPicking(null)}
        title={picking === "secondary" ? "Pomocnicze mięśnie" : "Główne mięśnie"}
        picked={picking === "secondary" ? secondary : main}
        locked={picking === "secondary" ? main : []}
        onChange={picking === "secondary" ? onSecondary : setMain}
      />
    </>
  );
}
