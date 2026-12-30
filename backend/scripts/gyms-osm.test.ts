import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHAINS, chainName, dedupe, isGym, tellApart, toSeed, withAddress, withClubs, type ChainClub, type GymSeed } from "./gyms-osm.js";

const seed = (over: Partial<GymSeed> = {}): GymSeed => ({ osmId: "node/1", name: "Zdrofit", street: null, city: null, latitude: 52.2, longitude: 21, ...over });

describe("gyms-osm", () => {
  it.each(["Zdrofit", "GymMate", "Fitness & Spa", "Siłownia Fit & Dance", "Crossfit 72D", "Bodytech.pl", "Arkon Squash & Gym"])("keeps %s", (name) => {
    expect(isGym({ name })).toBe(true);
  });
  it.each(["Joga Życia", "Studio Figura", "Szkoła podstawowa", "Siłownia pod chmurką", "Siłownia zewnętrzna", "stacja nr. 7", "Sala gimnastyczna", "Akademia Boksu", "EMS Studio", "spa", "FlyPark", "Hala sportowa im. Olimpijczyków", ""])("drops %s", (name) => {
    expect(isGym({ name })).toBe(false);
  });
  it("uses the sport tag when the name says nothing", () => {
    expect(isGym({ name: "Mata", sport: "yoga;pilates" })).toBe(false);
    expect(isGym({ name: "Mata", sport: "yoga;fitness" })).toBe(true);
    expect(isGym({ name: "Biurowa", access: "private" })).toBe(false);
  });
  it("reads the address and the centre of a building", () => {
    expect(toSeed({ type: "way", id: 7, center: { lat: 50, lon: 20 }, tags: { name: " Best  Gym ", "addr:street": "Długa", "addr:housenumber": "5", "addr:city": "Kraków" } })).toEqual(
      { osmId: "way/7", name: "Best Gym", street: "Długa 5", city: "Kraków", latitude: 50, longitude: 20 });
  });
  it("merges the same name nearby and keeps the fuller row; other branches stay", () => {
    const rows = [seed(), seed({ osmId: "way/2", city: "Warszawa", latitude: 52.2002 }), seed({ osmId: "node/3", latitude: 52.3 })];
    expect(dedupe(rows).map((g) => g.osmId)).toEqual(["node/3", "way/2"]);
  });
  it("fills only missing address parts", () => {
    expect(withAddress(seed({ city: "Łódź" }), { road: "Piotrkowska", house_number: "1", city: "Inne" })).toMatchObject({ street: "Piotrkowska 1", city: "Łódź" });
    expect(withAddress(seed(), { road: "16", municipality: "gmina Dobra" })).toMatchObject({ street: null, city: "Dobra" });
  });
  it.each([
    ["Xtreme Fitness Gym", null, "Xtreme Fitness Gyms"],
    ["XTreme Fitness Radomsko", "Radomsko", "Xtreme Fitness Gyms"],
    ["Xtreme Fitness Gyms - Kielce", "Kielce", "Xtreme Fitness Gyms"],
    ["Siłownia Just Gym", "Radom", "Just GYM"],
    ["Well Fitness - Warszawa, Bemowo", "Warszawa", "Well Fitness Bemowo"],
    ["Calypso Klub Fitness", "Łódź", "Calypso"],
    ["Zdrofit Kraków Zakopiańska", "Kraków", "Zdrofit Zakopiańska"],
    ["36 min", "Buk", "36 Minut"],
    ["City Fitness", "Lublin", "City Fitness"],
    ["Siłownia Gladiator", "Łódź", "Siłownia Gladiator"],
  ])("writes a chain one way: %s", (name, city, expected) => {
    expect(chainName(name, city)).toBe(expected);
  });
  it("puts the chain's own clubs over the map: same club, taken-over club, new club; others stay", () => {
    const club = (over: Partial<ChainClub> = {}): ChainClub => ({ brand: "Zdrofit", place: null, street: "Długa 5", city: "Warszawa", latitude: 52.2, longitude: 21, url: "https://zdrofit.pl/kluby-fitness/warszawa-dluga/", ...over });
    const rows = withClubs(
      [seed({ latitude: 52.201 }), seed({ osmId: "node/2", name: "Fabryka Formy", latitude: 53 }), seed({ osmId: "node/3", name: "Inna", latitude: 54 })],
      [club(), club({ place: "Arkadia", latitude: 53.0002 }), club({ latitude: 54 })],
    );
    expect(rows.map((g) => [g.osmId, g.name])).toEqual([
      ["chain/zdrofit.pl/kluby-fitness/warszawa-dluga", "Zdrofit"],
      ["node/1", "Zdrofit"],
      ["node/2", "Zdrofit Arkadia"],
      ["node/3", "Inna"],
    ]);
  });
  it("adds the street to clubs of a chain with the same name in one city, and only to them", () => {
    const names = tellApart([seed({ street: "Długa 5" }), seed({ street: "Krótka 1" }), seed({ city: "Łódź" }), seed({ name: "Siła" }), seed({ name: "Siła" })]).map((g) => g.name);
    expect(names).toEqual(["Zdrofit, Długa 5", "Zdrofit, Krótka 1", "Zdrofit", "Siła", "Siła"]);
  });
  it("the clients know every chain of the list as one (gymSearch.json)", () => {
    const { chains } = JSON.parse(readFileSync(new URL("../../shared/parity/gymSearch.json", import.meta.url), "utf8")) as { chains: string[] };
    expect(chains).toEqual(CHAINS.map(([name]) => name));
  });
});
