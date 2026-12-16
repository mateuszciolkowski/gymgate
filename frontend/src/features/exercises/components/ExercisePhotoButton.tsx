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

/** Photo button and modal; `thumbnail` shows the first photo itself as the button, `size` px square (workout card, exercise details, #297). */
export function ExercisePhotoButton({ photos, exerciseName, thumbnail = false, size = 40 }: { photos?: ExercisePhoto[]; exerciseName: string; thumbnail?: boolean; size?: number }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!photos || photos.length === 0) return null;
  const sorted = sortPhotosByStage(photos);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
        className={
          thumbnail
            ? "hit-44 p-0 rounded-[10px] cursor-pointer shrink-0 overflow-hidden"
            : "hit-44 w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors"
        }
        style={
          thumbnail
            ? { width: size, height: size, background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }
            : { background: "var(--gg-surface2)", color: "var(--gg-text-sub)", minHeight: 32 }
        }
        title="Pokaż zdjęcie"
        aria-label="Pokaż zdjęcie"
      >
        {thumbnail ? (
          <img src={resolvePhotoUrl(sorted[0].photoUrl, API_BASE)} crossOrigin="anonymous" alt="" className="w-full h-full object-cover block" />
        ) : (
          <PhotoIcon className="w-[13px] h-[13px] shrink-0" />
        )}
      </button>

      {createPortal(
        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={exerciseName} maxWidth="md">
          <div className="flex flex-col gap-3">
            {sorted.map((photo) => (
              <div key={photo.id}>
                {photos.length > 1 && (
                  <p className="text-label font-semibold mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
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
