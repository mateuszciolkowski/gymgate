import { Modal } from "@/components/ui";

interface ExerciseSwapModalProps {
  isOpen: boolean;
  options: { id: string; name: string }[];
  onClose: () => void;
  onPick: (exerciseId: string) => void;
}

/** "Zamień ćwiczenie": the other choices of the item's plan slot (#295). */
export function ExerciseSwapModal({ isOpen, options, onClose, onPick }: ExerciseSwapModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Zamień ćwiczenie" maxWidth="sm">
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            onClick={() => { onClose(); onPick(option.id); }}
            className="w-full px-3.5 py-3 rounded-xl text-left text-[14px] font-semibold cursor-pointer"
            style={{ color: "var(--gg-text)", background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}
          >
            {option.name}
          </button>
        ))}
      </div>
    </Modal>
  );
}
