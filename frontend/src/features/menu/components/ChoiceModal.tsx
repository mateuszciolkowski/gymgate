import { Modal } from "@/components/ui";

interface ChoiceModalProps<T extends string | number> {
  title: string;
  subtitle: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onSave: (value: T) => void;
  onClose: () => void;
}

/** A settings value picked from a row of options: "Cel tygodniowy" (#222), "Przyciski − i +" (#207), "Sylwetka" (#147). */
export function ChoiceModal<T extends string | number>({ title, subtitle, options, value, onSave, onClose }: ChoiceModalProps<T>) {
  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={subtitle} maxWidth="md">
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="group" aria-label={title}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onSave(o.value)}
            className="hit-44 py-3 text-[16px] font-bold border-none cursor-pointer rounded-xl transition-all num-tabular"
            style={{
              background: value === o.value ? "var(--gg-a1)" : "var(--gg-surface2)",
              color: value === o.value ? "var(--gg-on-accent)" : "var(--gg-text)",
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Modal>
  );
}
