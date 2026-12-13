/**
 * Builds prisma/data/gyms-pl.json (#249): gyms in Poland from OpenStreetMap, filtered, without duplicates,
 * with missing addresses filled from coordinates. Run by hand, rarely; the result is reviewed and committed.
 *
 *   npx tsx scripts/gyms-osm.ts <cache-dir>
 *
 * The cache directory keeps the raw download and every geocoder answer, so an interrupted run continues.
 * Data © OpenStreetMap contributors (ODbL). Nominatim allows at most one request per second, one at a time.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface GymSeed {
  osmId: string;
  name: string;
  street: string | null;
  city: string | null;
  latitude: number;
  longitude: number;
}

const OUTDOOR = /zewnętrzn|plenerow|pod chmur|street ?workout|ścieżk|^stacja nr|park wodny/i;
const GYM_NAME = /siłowni|fitness|gym(?!nast)|crossfit/i;
const OTHER_NAME =
  /jog[aięi]|yoga|pilates|tańc|taniec|tanec|dance|studio figura|balet|aikido|karate|judo|boks|boxing|fight|\bmma\b|jitsu|walki|sztuk walk|taekwondo|capoeira|basen|pływal|squash|tenis|wspinacz|szkoł|przedszkol|rehabilit|fizjo|fizyko|terapi|masaż|\bspa\b|gimnast|akrobat|\bems\b|strzeln|bowling|trampolin|\bjump|hala sportowa|sala (gim|gmi|wielo)|park linowy|flypark|freestyle|^gok$/i;
const OTHER_SPORT = new Set(["yoga", "pilates", "dance", "gymnastics", "martial_arts", "squash", "safety_training", "athletics"]);

/** Gyms, fitness clubs and crossfit. A name that says "gym" wins over a studio word ("Fitness & Spa" stays). */
export function isGym(tags: Record<string, string>): boolean {
  const name = tags.name?.trim();
  if (!name || OUTDOOR.test(name) || tags.access === "private" || tags.leisure === "fitness_station") return false;
  if (GYM_NAME.test(name)) return true;
  if (OTHER_NAME.test(name)) return false;
  const sports = (tags.sport ?? "").split(";").map((s) => s.trim()).filter(Boolean);
  return sports.length === 0 || !sports.every((s) => OTHER_SPORT.has(s));
}

export function toSeed(e: OsmElement): GymSeed | null {
  const t = e.tags ?? {};
  const latitude = e.lat ?? e.center?.lat;
  const longitude = e.lon ?? e.center?.lon;
  if (!isGym(t) || latitude === undefined || longitude === undefined) return null;
  const road = t["addr:street"] ?? t["addr:place"];
  return {
    osmId: `${e.type}/${e.id}`,
    name: t.name!.trim().replace(/\s+/g, " ").slice(0, 200),
    street: road ? [road, t["addr:housenumber"]].filter(Boolean).join(" ") : null,
    city: t["addr:city"] ?? null,
    latitude,
    longitude,
  };
}

/** Same name within about 100 m is one gym; the row with more address data stays. */
export function dedupe(rows: GymSeed[]): GymSeed[] {
  const score = (g: GymSeed) => (g.street ? 1 : 0) + (g.city ? 1 : 0);
  const out: GymSeed[] = [];
  for (const row of [...rows].sort((a, b) => score(b) - score(a) || a.osmId.localeCompare(b.osmId))) {
    const same = out.some(
      (o) =>
        o.name.toLowerCase() === row.name.toLowerCase() &&
        Math.abs(o.latitude - row.latitude) < 0.001 &&
        Math.abs(o.longitude - row.longitude) < 0.0015,
    );
    if (!same) out.push(row);
  }
  return out.sort((a, b) => a.osmId.localeCompare(b.osmId));
}

/** Fills only what is missing from a Nominatim `address` object. */
export function withAddress(gym: GymSeed, a: Record<string, string>): GymSeed {
  // A numeric "road" is the number of a national road, not an address.
  const road = [a.road, a.pedestrian, a.footway, a.square].find((r) => r && !/^\d+$/.test(r));
  return {
    ...gym,
    street: gym.street ?? (road ? [road, a.house_number].filter(Boolean).join(" ") : null),
    city: gym.city ?? a.city ?? a.town ?? a.village ?? a.hamlet ?? a.municipality?.replace(/^gmina /, "") ?? null,
  };
}

// ---- network -----------------------------------------------------------------------------

const HEADERS = { "User-Agent": "gym-list-import/1.0" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Only fitness_centre: adding sports_centre makes the public server time out (502).
const QUERY = `[out:json][timeout:120];
area["ISO3166-1"="PL"][admin_level=2]->.pl;
nwr["leisure"="fitness_centre"](area.pl);
out center tags;`;

async function download(cacheDir: string): Promise<OsmElement[]> {
  const file = path.join(cacheDir, "overpass.json");
  if (!existsSync(file)) {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: HEADERS,
      body: new URLSearchParams({ data: QUERY }),
    });
    if (!res.ok) throw new Error(`Overpass: HTTP ${res.status}`);
    writeFileSync(file, await res.text());
  }
  return (JSON.parse(readFileSync(file, "utf8")) as { elements: OsmElement[] }).elements;
}

async function reverse(gym: GymSeed, cacheDir: string): Promise<Record<string, string>> {
  const file = path.join(cacheDir, `${gym.osmId.replace("/", "-")}.json`);
  if (!existsSync(file)) {
    await sleep(1100);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=pl&lat=${gym.latitude}&lon=${gym.longitude}`;
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) throw new Error(`Nominatim: HTTP ${res.status}`); // stop, never hammer; the cache lets a rerun continue
    writeFileSync(file, await res.text());
  }
  return (JSON.parse(readFileSync(file, "utf8")) as { address?: Record<string, string> }).address ?? {};
}

async function main(): Promise<void> {
  const cacheDir = process.argv[2];
  if (!cacheDir) throw new Error("Usage: tsx scripts/gyms-osm.ts <cache-dir>");
  mkdirSync(cacheDir, { recursive: true });
  const gyms = dedupe((await download(cacheDir)).map(toSeed).filter((g) => g !== null));
  const missing = gyms.filter((g) => !g.street || !g.city).length;
  console.log(`${gyms.length} gyms, ${missing} without a full address`);
  const out: GymSeed[] = [];
  for (const gym of gyms) {
    out.push(gym.street && gym.city ? gym : withAddress(gym, await reverse(gym, cacheDir)));
    if (out.length % 100 === 0) console.log(`${out.length}/${gyms.length}`);
  }
  const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "../prisma/data/gyms-pl.json");
  mkdirSync(path.dirname(target), { recursive: true });
  // One gym per line: a later update gives a readable diff.
  writeFileSync(target, `[\n${out.map((g) => JSON.stringify(g)).join(",\n")}\n]\n`);
  console.log(`saved ${out.length}, without city: ${out.filter((g) => !g.city).length}, without street: ${out.filter((g) => !g.street).length}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
