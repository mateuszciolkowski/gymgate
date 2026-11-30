import { useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/ui/Modal";
import { resolveUploadUrl } from "@/utils/uploadUrl";

/** "Zobacz filmik" under the exercise photos: opens the demo video (one rep and the return) in its own modal. Renders nothing without a video. */
export function ExerciseVideoButton({ videoUrl, exerciseName }: { videoUrl?: string | null; exerciseName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!videoUrl) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setFailed(false);
          setIsOpen(true);
        }}
        className="w-full rounded-xl border-none cursor-pointer py-2.5 text-sm font-semibold"
        style={{ background: "var(--gg-surface2)", color: "var(--gg-text)" }}
      >
        Zobacz filmik
      </button>
      {createPortal(
        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={exerciseName} maxWidth="md">
          {failed ? (
            <p className="text-sm text-center py-8" style={{ color: "var(--gg-text-muted)" }}>
              {navigator.onLine ? "Nie udało się wczytać filmiku" : "Filmik niedostępny offline"}
            </p>
          ) : (
            <video
              src={resolveUploadUrl(videoUrl)}
              autoPlay
              loop
              muted
              playsInline
              onError={() => setFailed(true)}
              className="w-full rounded-xl aspect-square bg-white"
              style={{ border: "1px solid var(--gg-border)" }}
            />
          )}
        </Modal>,
        document.body,
      )}
    </>
  );
}
