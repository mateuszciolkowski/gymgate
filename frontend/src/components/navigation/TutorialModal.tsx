import { Modal } from "@/components/ui";
import { TOUR_TOPICS, type TourTopic } from "@/utils/tour";

/** "Samouczek" (ADR 116): the tutorials to choose from; a chosen one closes the window and lights up its first button. */
export function TutorialModal({ isOpen, onClose, onRun }: { isOpen: boolean; onClose: () => void; onRun: (topic: TourTopic) => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Samouczek" subtitle="Wybierz, co pokazać. Aplikacja zaznaczy kolejne przyciski." maxWidth="sm">
      <div className="flex flex-col">
        {TOUR_TOPICS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            data-testid={`tutorial-${t.id}`}
            onClick={() => {
              onClose();
              onRun(t.id);
            }}
            className="min-h-14 py-2.5 w-full flex flex-col justify-center text-left bg-transparent border-0 cursor-pointer"
            style={{ borderTop: i ? "1px solid var(--gg-border)" : undefined }}
          >
            <span className="text-[15px] font-bold leading-5" style={{ color: "var(--gg-text)" }}>{t.label}</span>
            <span className="text-[13px] leading-5" style={{ color: "var(--gg-text-sub)" }}>{t.desc}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
