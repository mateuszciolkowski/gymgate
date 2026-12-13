export interface Position {
  latitude: number;
  longitude: number;
}

interface Located {
  latitude?: number | null;
  longitude?: number | null;
}

const MAX_RESULTS = 30;
const rad = (deg: number) => (deg * Math.PI) / 180;

function metresBetween(a: Position, b: Position): number {
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** "450 m", "5,5 km", "284 km". */
export function formatDistance(metres: number): string {
  const tens = Math.round(metres / 10) * 10;
  if (tens < 1000) return `${tens} m`;
  const km = Math.round(metres / 100) / 10;
  return km < 10 ? `${km.toFixed(1).replace(".", ",")} km` : `${Math.round(km)} km`;
}

/** Gyms with coordinates, nearest first (fixture `shared/parity/gymNear.json`). Runs on the device: the position is never sent. */
export function nearestGyms<T extends Located>(gyms: readonly T[], position: Position): Array<{ gym: T; distance: string }> {
  return gyms
    .flatMap((gym) => (gym.latitude == null || gym.longitude == null ? [] : [{ gym, metres: metresBetween(position, { latitude: gym.latitude, longitude: gym.longitude }) }]))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, MAX_RESULTS)
    .map(({ gym, metres }) => ({ gym, distance: formatDistance(metres) }));
}
