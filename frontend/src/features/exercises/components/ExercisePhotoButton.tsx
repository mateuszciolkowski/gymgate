import { useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/ui/Modal";
import { PhotoIcon } from "@/components/icons";
import { API_BASE } from "@/config/api";
import { resolvePhotoUrl } from "@/utils/photoCache";
import { sortPhotosByStage } from "@/utils/photoOrder";

interface ExercisePhoto {
  id: string;
  photoStage: string;
  photoUrl: string;
}

const STAGE_LABELS: Record<string, string> = {
  START: "Pozycja startowa",
  MIDDLE: "Pozycja pośrednia",
  END: "Pozycja końcowa",
};

/** Photo button and modal; `labeled` is the big "Pokaż zdjęcie" button of a workout's exercise card. */
export function ExercisePhotoButton({ photos, exerciseName, labeled = false }: { photos?: ExercisePhoto[]; exerciseName: string; labeled?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!photos || photos.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
        className={
          labeled
            ? "min-h-10 px-3.5 rounded-xl cursor-pointer inline-flex items-center gap-2 text-[13px] font-semibold transition-colors"
            : "hit-44 w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors"
        }
        style={
          labeled
            ? { background: "var(--gg-surface2)", color: "var(--gg-text)", border: "1px solid var(--gg-border-med)" }
            : { background: "var(--gg-surface2)", color: "var(--gg-text-sub)", minHeight: 32 }
        }
        title="Pokaż zdjęcie"
      >
        <PhotoIcon className={labeled ? "w-4 h-4 shrink-0" : "w-[13px] h-[13px] shrink-0"} />
        {labeled && "Pokaż zdjęcie"}
      </button>

      {createPortal(
        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={exerciseName} maxWidth="md">
          <div className="flex flex-col gap-3">
            {sortPhotosByStage(photos).map((photo) => (
              <div key={photo.id}>
                {photos.length > 1 && (
                  <p className="text-[11px] font-semibold mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
                    {STAGE_LABELS[photo.photoStage] ?? photo.photoStage}
                  </p>
                )}
                <img
                  src={resolvePhotoUrl(photo.photoUrl, API_BASE)}
                  // A CORS request, so the service worker can check the status before caching it (vite.config.ts).
                  crossOrigin="anonymous"
                  alt={STAGE_LABELS[photo.photoStage] ?? photo.photoStage}
                  className="w-full rounded-xl"
                  style={{ border: "1px solid var(--gg-border)" }}
                />
              </div>
            ))}
          </div>
        </Modal>,
        document.body,
      )}
    </>
  );
}
