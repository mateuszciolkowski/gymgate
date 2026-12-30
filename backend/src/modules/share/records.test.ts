import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { workoutRecords } from "./records.js";

// The public page and both clients say "Rekord" about the same workouts (ADR 162).
const fixture = JSON.parse(readFileSync(new URL("../../../../shared/parity/workoutRecords.json", import.meta.url), "utf8"));

it.each(fixture.cases)("$name", ({ workouts, place, expected }) => {
  expect(Object.fromEntries(workoutRecords(workouts, place ?? { home: null, machineGym: {} }))).toEqual(expected);
});
