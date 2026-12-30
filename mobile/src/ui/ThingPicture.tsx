import { Image } from "expo-image";
import washer from "../../assets/things/washer.webp";
import motorcycle from "../../assets/things/motorcycle.webp";
import car from "../../assets/things/car.webp";
import elephant from "../../assets/things/elephant.webp";
import bus from "../../assets/things/bus.webp";
import truck from "../../assets/things/truck.webp";
import plane from "../../assets/things/plane.webp";
import tower from "../../assets/things/tower.webp";
import type { ThingId } from "@/domain/liftedKg";

export const THING_PICTURES: Record<ThingId, number> = { washer, motorcycle, car, elephant, bus, truck, plane, tower };

/** Cartoon of a thing the kilograms compare to, in the greens of the app; sources in `assets/things/CREDITS.md` (ADR 121). */
export const ThingPicture = ({ thing, width }: { thing: ThingId; width: number }) => (
  <Image source={THING_PICTURES[thing]} style={{ width, height: width * 0.75 }} contentFit="contain" accessible={false} />
);
