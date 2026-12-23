import { useState } from "react";
import { Button, FilterChip, Modal } from "@/components/ui";
import { BODY_PARTS, muscleLabel, musclesOfPart } from "@/utils/muscles";
import { partState, toggleMuscle, togglePart } from "../musclePick";

interface MusclePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  picked: string[];
  onChange: (picked: string[]) => void;
  title?: string;
  /** Shown but not pickable (the main muscles while picking the helper ones). */
  locked?: string[];
}

const chipStyle = (active: boolean) => ({
  background: active ? "var(--gg-btn-bg)" : "var(--gg-surface2)",
  color: active ? "var(--gg-on-accent)" : "var(--gg-text-sub)",
});

/**
 * Body parts as chips; tapping a part shows its detailed muscles (one part open at a time) with
 * "Wszystkie mięśnie: <part>" picking the whole part (ADR 029, ADR 034). A part with one muscle toggles it directly.
 * The exercise list filter and the exercise form share it; `locked` muscles count as picked for a part but never change.
 */
export function MusclePickerModal({ isOpen, onClose, picked, onChange, title = "Partia", locked = [] }: MusclePickerModalProps) {
  const [open, setOpen] = useState<string | null>(null);
  const withLocked = [...picked, ...locked];
  const pick = (part: string) => onChange(togglePart(withLocked, part).filter((m) => !locked.includes(m)));
  const openPart = BODY_PARTS.find((p) => p.value === open);
  const openState = openPart ? partState(withLocked, openPart.value) : "none";
  const close = () => {
    setOpen(null);
    onClose();
  };
  return (
    <Modal isOpen={isOpen} onClose={close} title={title}>
      <div className="flex flex-col gap-3 overflow-y-auto -mx-1 px-1" style={{ maxHeight: "calc(100dvh - 240px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))" }}>
        <div className="flex flex-wrap gap-2">
          {BODY_PARTS.map((p) => {
            const muscles = musclesOfPart(p.value);
            const single = muscles.length === 1;
            const count = muscles.filter((m) => withLocked.includes(m)).length;
            return (
              <button
                key={p.value}
                type="button"
                {...(single ? { "aria-pressed": count > 0 } : { "aria-expanded": open === p.value })}
                disabled={muscles.every((m) => locked.includes(m))}
                onClick={() => (single ? pick(p.value) : setOpen(open === p.value ? null : p.value))}
                className="min-h-9 px-3.5 rounded-full cursor-pointer text-[14px] font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  ...chipStyle(count > 0),
                  border: open === p.value ? "2px solid var(--gg-text)" : "2px solid transparent",
                }}
              >
                {p.label}
                {!single && count > 0 && <span aria-hidden="true">{` · ${count}`}</span>}
              </button>
            );
          })}
        </div>
        {openPart && (
          <div role="group" aria-label={openPart.label} className="flex flex-wrap gap-2 pt-3" style={{ borderTop: "1px solid var(--gg-border)" }}>
            <button
              type="button"
              role="checkbox"
              aria-checked={openState === "all" ? true : openState === "some" ? "mixed" : false}
              disabled={musclesOfPart(openPart.value).every((m) => locked.includes(m))}
              onClick={() => pick(openPart.value)}
              className="min-h-9 px-3.5 rounded-full border-none cursor-pointer text-[14px] font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40"
              style={chipStyle(openState === "all")}
            >
              {`Wszystkie mięśnie: ${openPart.label}`}
            </button>
            {musclesOfPart(openPart.value).map((m) => (
              <FilterChip key={m} label={muscleLabel(m)} isActive={picked.includes(m)} disabled={locked.includes(m)} onClick={() => onChange(toggleMuscle(picked, m))} />
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2 mt-4">
        <Button type="button" variant="secondary" fullWidth disabled={picked.length === 0} onClick={() => onChange([])}>
          Wyczyść
        </Button>
        <Button type="button" fullWidth onClick={close}>
          Gotowe
        </Button>
      </div>
    </Modal>
  );
}
