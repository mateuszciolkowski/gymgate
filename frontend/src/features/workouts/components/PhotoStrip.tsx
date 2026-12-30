import { API_BASE } from "@/config/api";
import type { Exercise } from "@/types";
import { resolvePhotoUrl } from "@/utils/photoCache";
import { sortPhotosByStage } from "@/utils/photoOrder";

/** What waits in the workout, in pictures (ADR 141): up to four tiles, the last one says how many more. Nothing without photos. */
export function PhotoStrip({ exercises, total }: { exercises: Pick<Exercise, "id" | "name" | "photos">[]; /** All exercises of the day. */ total: number }) {
  const pictured = exercises.filter((e) => e.photos?.length);
  if (pictured.length === 0) return null;
  const shown = pictured.slice(0, total > 4 || pictured.length < total ? 3 : 4);
  const more = total - shown.length;
  return (
    <div className="grid grid-cols-4 gap-2 max-w-[360px]" data-testid="photo-strip">
      {shown.map((e) => (
        <img key={e.id} src={resolvePhotoUrl(sortPhotosByStage(e.photos!)[0]!.photoUrl, API_BASE)} crossOrigin="anonymous" alt={e.name} className="gg-look-thumb block w-full aspect-square object-cover rounded-xl" style={{ background: "var(--gg-surface2)" }} onError={(ev) => { ev.currentTarget.style.visibility = "hidden"; }} />
      ))}
      {more > 0 && (
        <span className="aspect-square rounded-xl flex items-center justify-center text-[15px] font-bold num-tabular" style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}>
          <span className="sr-only">i jeszcze </span>+{more}
        </span>
      )}
    </div>
  );
}
