import { describe, expect, it } from "vitest";
import { dedupe, isGym, toSeed, withAddress, type GymSeed } from "./gyms-osm.js";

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
});
