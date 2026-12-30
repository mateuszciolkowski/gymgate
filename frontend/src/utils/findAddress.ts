import type { Position } from "./gymNear";

/**
 * The place of a gym's address from OpenStreetMap (ADR 164), null when it is not known there. Only the admin panel asks,
 * once per tap or save: the public service allows no more than that.
 */
export async function findAddress(street: string, city: string): Promise<Position | null> {
  const place = street.replace(/^\s*(ul|al|pl|os)\.\s*/i, "").trim();
  if (!place && !city.trim()) return null;
  const query = new URLSearchParams({ format: "jsonv2", limit: "1", countrycodes: "pl", q: [place, city.trim()].filter(Boolean).join(", ") });
  const answer = await fetch(`https://nominatim.openstreetmap.org/search?${query}`);
  if (!answer.ok) throw new Error("Nie udało się sprawdzić adresu");
  const [hit] = (await answer.json()) as Array<{ lat: string; lon: string }>;
  return hit ? { latitude: Number(hit.lat), longitude: Number(hit.lon) } : null;
}
