import { useState } from "react";
import { FilterChip } from "@/components/ui";
import { EQUIPMENT, bodyPartLabel, bodyPartOf, muscleLabel } from "@/utils/muscles";
import { PRIMARY_HINT, resolvePrimary } from "@/utils/primaryMuscles";
import { MusclePickerModal } from "./MusclePickerModal";
import { MuscleRoleSwitch } from "./MuscleRoleSwitch";

interface ExerciseMuscleFieldsProps {
  equipment: string | null;
  onEquipment: (equipment: string | null) => void;
  muscles: string[];
  onMuscles: (muscles: string[]) => void;
  primary: string[];
  onPrimary: (primary: string[]) => void;
  disabled?: boolean;
}

const Label = ({ children }: { children: string }) => (
  <p className="text-[12px] font-bold mb-2 m-0" style={{ color: "var(--gg-text-sub)" }}>{children}</p>
);

/** "Sprzęt" and the detailed muscles with their role, shared by the add and edit forms (ADR 029). */
export function ExerciseMuscleFields({ equipment, onEquipment, muscles, onMuscles, primary, onPrimary, disabled }: ExerciseMuscleFieldsProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const primaryNow = resolvePrimary(muscles, primary);
  const setRole = (m: string, main: boolean) => onPrimary(main ? [...primaryNow, m] : primaryNow.filter((x) => x !== m));
  const options = [...EQUIPMENT, { value: null, label: "Nie podano" }];

  return (
    <>
      <div role="group" aria-label="Sprzęt">
        <Label>Sprzęt</Label>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <FilterChip key={o.value ?? "none"} label={o.label} isActive={equipment === o.value} onClick={() => !disabled && onEquipment(o.value)} />
          ))}
        </div>
      </div>

      <div role="group" aria-label="Mięśnie">
        <Label>Mięśnie</Label>
        <div className="flex flex-col gap-3">
          {muscles.map((m) => (
            <div key={m} className="flex flex-col gap-1.5">
              <p className="m-0 text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>
                {muscleLabel(m)}
                <span className="font-normal text-[12px]" style={{ color: "var(--gg-text-muted)" }}> · {bodyPartLabel(bodyPartOf(m))}</span>
              </p>
              <MuscleRoleSwitch
                label={muscleLabel(m)}
                primary={primaryNow.includes(m)}
                lockMain={primaryNow.length === 1}
                disabled={disabled}
                onChange={(main) => setRole(m, main)}
              />
            </div>
          ))}
        </div>
        {muscles.length > 0 && <p className="mt-2 text-[12px]" style={{ color: "var(--gg-text-sub)" }}>{PRIMARY_HINT}</p>}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          disabled={disabled}
          aria-haspopup="dialog"
          className="mt-2 min-h-11 text-[13px] font-semibold border-none bg-transparent cursor-pointer p-0"
          style={{ color: "var(--gg-a2)" }}
        >
          {muscles.length > 0 ? "Zmień mięśnie" : "+ Wybierz mięśnie"}
        </button>
      </div>
      <MusclePickerModal isOpen={pickerOpen} onClose={() => setPickerOpen(false)} picked={muscles} onChange={onMuscles} title="Mięśnie" />
    </>
  );
}
