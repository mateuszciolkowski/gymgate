import { Button, FilterChip, Modal } from "@/components/ui";
import { BODY_PARTS, muscleLabel, musclesOfPart } from "@/utils/muscles";
import { partState, toggleMuscle, togglePart } from "../musclePick";

interface MusclePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  picked: string[];
  onChange: (picked: string[]) => void;
  title?: string;
}

/**
 * Body parts with their detailed muscles (ADR 029): a part picks all of its muscles, a chip just one.
 * The exercise list filter and the exercise form share it.
 */
export function MusclePickerModal({ isOpen, onClose, picked, onChange, title = "Partia" }: MusclePickerModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="flex flex-col gap-3 overflow-y-auto -mx-1 px-1" style={{ maxHeight: "calc(100dvh - 240px)" }}>
        {BODY_PARTS.map((p) => {
          const state = partState(picked, p.value);
          const muscles = musclesOfPart(p.value);
          return (
            <div key={p.value} className="flex flex-col gap-2">
              <button
                type="button"
                role="checkbox"
                aria-checked={state === "all" ? true : state === "some" ? "mixed" : false}
                onClick={() => onChange(togglePart(picked, p.value))}
                className="min-h-11 flex items-center gap-2.5 rounded-lg border-none bg-transparent cursor-pointer text-left text-[15px] font-bold p-0"
                style={{ color: "var(--gg-text)" }}
              >
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-md flex items-center justify-center text-[13px] shrink-0"
                  style={{
                    background: state === "all" ? "var(--gg-btn-bg)" : state === "some" ? "var(--gg-surface3)" : "transparent",
                    color: "var(--gg-on-accent)",
                    border: state === "none" ? "1.5px solid var(--gg-border-med, var(--gg-border))" : "none",
                  }}
                >
                  {state === "all" ? "✓" : state === "some" ? "–" : ""}
                </span>
                {p.label}
              </button>
              {muscles.length > 1 && (
                <div className="flex flex-wrap gap-2 pl-7">
                  {muscles.map((m) => (
                    <FilterChip key={m} label={muscleLabel(m)} isActive={picked.includes(m)} onClick={() => onChange(toggleMuscle(picked, m))} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 mt-4">
        <Button type="button" variant="secondary" fullWidth disabled={picked.length === 0} onClick={() => onChange([])}>
          Wyczyść
        </Button>
        <Button type="button" fullWidth onClick={onClose}>
          Gotowe
        </Button>
      </div>
    </Modal>
  );
}
