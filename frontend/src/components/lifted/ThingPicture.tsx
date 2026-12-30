import type { ThingId } from "@/utils/liftedKg";
import { THING_PICTURES } from "./thingPictures";

/** Cartoon of a thing the kilograms compare to, in the greens of the app; sources in `assets/things/CREDITS.md` (ADR 121). */
export const ThingPicture = ({ thing, width, className }: { thing: ThingId; width: number; className?: string }) => (
  <img src={THING_PICTURES[thing]} alt="" width={width} height={width * 0.75} className={className} />
);
