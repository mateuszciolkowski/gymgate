import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/ui/Modal";
import { PhotoIcon } from "@/components/icons";
import { API_BASE } from "@/config/api";
import { resolvePhotoUrl } from "@/utils/photoCache";
import { sortPhotosByStage } from "@/utils/photoOrder";
import { GymPhoto } from "./GymPhoto";

interface ExercisePhoto {
  id: string;
  photoStage: string;
  photoUrl: string;
}

/* The photos stand one under another on a phone, side by side where there is room; always whole on the screen, without scrolling (#551). */
const STAGE_LABELS: Record<string, string> = {
  START: "Pozycja startowa",
  MIDDLE: "Pozycja pośrednia",
  END: "Pozycja końcowa",
};

/** Photo button and modal; `own` (an exercise in a workout with a gym) adds the "Moje zdjęcie" tab, also without other photos (#502); `thumbnail` shows the first photo itself as the button, `size` px square (workout card, exercise details, #297). */
export function ExercisePhotoButton({ photos, exerciseName, thumbnail = false, size = 40, own }: { photos?: ExercisePhoto[]; exerciseName: string; thumbnail?: boolean; size?: number; own?: { exerciseId: string; gymId: string } }) {
  const [isOpen, setIsOpen] = useState(false);
  // Offline without a saved copy: the icon instead of the browser's broken picture.
  const [photoFailed, setPhotoFailed] = useState(false);

  const [tab, setTab] = useState<"exercise" | "own">("exercise");

  const sorted = sortPhotosByStage(photos ?? []);
  if (sorted.length === 0 && !own) return null;
  const showsOwn = own && (tab === "own" || sorted.length === 0);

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
            ? "gg-thumb gg-look-thumb hit-44 p-0 rounded-[10px] cursor-pointer shrink-0 overflow-hidden"
            : "gg-icon-btn gg-look-fill hit-44 w-8 h-8 rounded-lg border-none cursor-pointer flex items-center justify-center shrink-0 transition-colors"
        }
        style={
          thumbnail
            ? { width: size, height: size }
            : { color: "var(--gg-text-sub)", minHeight: 32 }
        }
        title="Pokaż zdjęcie"
        aria-label="Pokaż zdjęcie"
      >
        {thumbnail && sorted[0] && !photoFailed ? (
          <img onError={() => setPhotoFailed(true)} src={resolvePhotoUrl(sorted[0].photoUrl, API_BASE)} crossOrigin="anonymous" alt="" className="w-full h-full object-cover block" />
        ) : (
          <PhotoIcon className="w-[13px] h-[13px] shrink-0" />
        )}
      </button>

      {createPortal(
        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={exerciseName} maxWidth={sorted.length > 1 && !showsOwn ? "wide" : "md"}>
          {own && sorted.length > 0 && (
            <div role="group" aria-label="Zdjęcia" className="gg-tabs gg-tabs-quiet flex mb-3">
              {(["exercise", "own"] as const).map((id) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className="gg-tab flex-1 min-h-11 px-1 text-[13px] font-bold cursor-pointer transition-all">
                  {id === "exercise" ? "Ćwiczenie" : "Moje zdjęcie"}
                </button>
              ))}
            </div>
          )}
          {showsOwn ? (
            <GymPhoto exerciseId={own.exerciseId} gymId={own.gymId} />
          ) : (
            <div className={`gg-photos grid${own ? " gg-photos-tabs" : ""} gap-3 md:grid-flow-col md:auto-cols-fr md:gap-4`} style={{ "--gg-photo-count": sorted.length } as CSSProperties}>
              {sorted.map((photo) => (
                <div key={photo.id} className="flex flex-col items-center">
                  {sorted.length > 1 && (
                    <p className="text-label font-semibold m-0 mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
                      {STAGE_LABELS[photo.photoStage] ?? photo.photoStage}
                    </p>
                  )}
                  <img
                    src={resolvePhotoUrl(photo.photoUrl, API_BASE)}
                    // A CORS request, so the service worker can check the status before caching it (vite.config.ts).
                    crossOrigin="anonymous"
                    alt={STAGE_LABELS[photo.photoStage] ?? photo.photoStage}
                    className="rounded-xl"
                    style={{ border: "1px solid var(--gg-border)" }}
                  />
                </div>
              ))}
            </div>
          )}
        </Modal>,
        document.body,
      )}
    </>
  );
}
