/**
 * Builds prisma/data/gyms-pl.json (#249): gyms in Poland from OpenStreetMap, filtered, without duplicates,
 * with missing addresses filled from coordinates. Run by hand, rarely; the result is reviewed and committed.
 *
 *   npx tsx scripts/gyms-osm.ts <cache-dir>
 *
 * The cache directory keeps the raw download and every geocoder answer, so an interrupted run continues.
 * The clubs of the big chains come from prisma/data/chain-clubs.json, read from the chains' own public pages (ADR 163),
 * and the names of every chain are written one way.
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

// ---- chains (ADR 163) --------------------------------------------------------------------

/** One club from the chain's own list. */
export interface ChainClub {
  brand: string;
  /** Mall or district, when the page names one that the street and city do not say. */
  place: string | null;
  street: string;
  city: string;
  latitude: number;
  longitude: number;
  url: string;
}

/** The one spelling of each chain and how its name begins on the map. Clients know the same chains (`gymSearch.json`). */
export const CHAINS: Array<[name: string, begins: RegExp]> = [
  ["Zdrofit", /^zdrofit\b/i],
  ["Xtreme Fitness Gyms", /^x-?treme ?fitness( gyms?)?\b/i],
  ["Well Fitness", /^well ?fitt?ness\b/i],
  ["Just GYM", /^just ?gym\b/i],
  ["CityFit", /^city ?fit\b/i],
  ["36 Minut", /^36 ?min(ut)?\b/i],
  ["Calypso", /^calypso\b/i],
  ["RMG GYM", /^rmg ?gym\b/i],
  ["Fabryka Formy", /^fabryka formy\b/i],
  ["McFit", /^mc ?fit\b/i],
  ["Smart Gym", /^smart ?gym\b/i],
  ["Energy Fitness", /^energy fitness\b/i],
  ["Best Gym", /^best ?gym\b/i],
  ["FitFabric", /^fit ?fabric\b/i],
  ["Endorfina Platinium", /^endorfina platinium\b/i],
  ["Fit Style Zone", /^fit style zone\b/i],
  ["Fitness For Life", /^fitness for life\b/i],
  ["Funfit II", /^funfit ii\b/i],
  ["Mrs. Sporty", /^mrs\.? ?sporty\b/i],
  ["Cube Fitness", /^cube fitness\b/i],
  ["Gym For You", /^gym ?for ?you\b/i],
  ["Gym No. 1", /^gym no\. ?1\b/i],
  ["GymCity", /^gym ?city\b/i],
  ["EMS FitFactory", /^ems fit ?factory\b/i],
];
/** Chains whose clubs were taken over: a club of the new chain at the same address is the same gym under a new name. */
const TAKEN_OVER = /^(fabryka formy|saturn|s4 |fitness for life|total fitness?|my fitness place|smart ?gym|well fittness)/i;
const LEADING = /^(siłownia|klub fitness|fitness klub|fitness club)\s+/i;
const FILLER = /^((fitness|gyms?|clubs?|klub|i|&|siłownia|24h?(\/7)?|sp\. z o\.o\.|sp\. k\.)(\s+|$)|[\s,.&/–-]+)+/i;

const chainOf = (name: string) => CHAINS.find(([, begins]) => begins.test(name.replace(LEADING, "")));

/** "Klub Fitness Zdrofit Kraków - Arkadia" in Kraków -> "Zdrofit Arkadia"; other names stay as they are. */
export function chainName(name: string, city: string | null): string {
  const chain = chainOf(name);
  if (!chain) return name;
  let rest = name.replace(LEADING, "").replace(chain[1], "");
  if (city) rest = rest.replace(new RegExp(`(^|[\\s,(-])${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[\\s,)-])`, "i"), " ");
  rest = rest.replace(FILLER, "").replace(FILLER, "").replace(/[()]/g, "").replace(/\s*-?\s*siłownia 24h?.*$/i, "").replace(/[\s,-]+$/, "").replace(/\s+/g, " ").trim();
  return rest ? `${chain[0]} ${rest}` : chain[0];
}

const metres = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) =>
  111_320 * Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180));
const streetWords = (street: string | null) => (street ?? "").toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 || /\d/.test(w));

/**
 * Puts the chains' own clubs over the map's rows. A club already on the map keeps its `osmId`, so workouts linked to it
 * stay linked: the same chain up to 250 m away (400 m on the same street), or a taken-over club up to 80 m away.
 * The rest are added under a key made from their page ("chain/zdrofit.pl/...").
 */
export function withClubs(gyms: GymSeed[], clubs: ChainClub[]): GymSeed[] {
  const pairs = clubs
    .flatMap((club) =>
      gyms.flatMap((gym) => {
        const far = metres(gym, club);
        if (far > 400) return [];
        const chain = chainOf(gym.name)?.[0];
        const street = streetWords(club.street).some((w) => w.length > 3 && streetWords(gym.street).includes(w));
        const same = chain === club.brand ? far <= 250 || street : TAKEN_OVER.test(gym.name) && far <= 80;
        return same ? [{ club, gym, far: chain === club.brand ? far : far + 400 }] : [];
      }),
    )
    .sort((a, b) => a.far - b.far);
  const gymOf = new Map<ChainClub, GymSeed>();
  const taken = new Set<GymSeed>();
  for (const { club, gym } of pairs) {
    if (gymOf.has(club) || taken.has(gym)) continue;
    gymOf.set(club, gym);
    taken.add(gym);
  }
  const fromClubs = clubs.map((club): GymSeed => ({
    osmId: gymOf.get(club)?.osmId ?? `chain/${club.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}`,
    name: club.place ? `${club.brand} ${club.place}` : club.brand,
    street: club.street,
    city: club.city,
    latitude: club.latitude,
    longitude: club.longitude,
  }));
  return [...gyms.filter((g) => !taken.has(g)), ...fromClubs].sort((a, b) => a.osmId.localeCompare(b.osmId));
}

/** Clubs of one chain with the same name in one city get their street too, because a workout shows only the name. */
export function tellApart(gyms: GymSeed[]): GymSeed[] {
  const key = (g: GymSeed) => `${g.name}|${g.city}`;
  const count = new Map<string, number>();
  for (const g of gyms) count.set(key(g), (count.get(key(g)) ?? 0) + 1);
  return gyms.map((g) => (chainOf(g.name) && g.street && count.get(key(g))! > 1 ? { ...g, name: `${g.name}, ${g.street}` } : g));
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
  const data = path.join(path.dirname(fileURLToPath(import.meta.url)), "../prisma/data");
  const target = path.join(data, "gyms-pl.json");
  const missing = gyms.filter((g) => !g.street || !g.city).length;
  console.log(`${gyms.length} gyms, ${missing} without a full address`);
  // A gym that has not moved keeps the address found last time, so the public server is asked only about new ones.
  const before = new Map((JSON.parse(readFileSync(target, "utf8")) as GymSeed[]).map((g) => [g.osmId, g]));
  const out: GymSeed[] = [];
  for (const gym of gyms) {
    const old = before.get(gym.osmId);
    const known = old && old.latitude === gym.latitude && old.longitude === gym.longitude ? { ...gym, street: gym.street ?? old.street, city: gym.city ?? old.city } : gym;
    out.push(known.street && known.city ? known : withAddress(known, await reverse(known, cacheDir)));
    if (out.length % 100 === 0) console.log(`${out.length}/${gyms.length}`);
  }
  const clubs = JSON.parse(readFileSync(path.join(data, "chain-clubs.json"), "utf8")) as ChainClub[];
  const list = tellApart(withClubs(out, clubs).map((g) => ({ ...g, name: chainName(g.name, g.city) })));
  // One gym per line: a later update gives a readable diff.
  writeFileSync(target, `[\n${list.map((g) => JSON.stringify(g)).join(",\n")}\n]\n`);
  console.log(`saved ${list.length}, without city: ${list.filter((g) => !g.city).length}, without street: ${list.filter((g) => !g.street).length}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
