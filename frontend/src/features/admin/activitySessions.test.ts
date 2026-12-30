import { expect, it } from "vitest";
import type { Activity } from "./adminApi";
import { sessionsOf } from "./activitySessions";

let n = 0;
const at = (time: string, action: string, details: Activity["details"] = null, user = "a"): Activity => ({ id: String(++n), action, client: "PWA", details, at: new Date(`2026-12-29T${time}:00`).toISOString(), userId: user, userName: user === "a" ? "Anna Kowalska" : "Jan Nowak" });

it("joins one person's entries into visits, also when two people train at the same time", () => {
  const sessions = sessionsOf([
    at("18:40", "workout.complete", { name: "Trening A" }),
    at("18:35", "set.add", { name: "Deska", durationSeconds: 60 }, "b"),
    at("18:30", "set.add", { name: "Przysiad", weight: 62.5, repetitions: 8 }),
    at("18:20", "set.add", { name: "Przysiad", weight: 60, repetitions: 10 }),
    at("18:19", "item.add", { name: "Przysiad" }),
    at("18:18", "workout.create", { name: "Trening A" }),
    at("18:17", "app.open"),
    at("09:00", "account.login"),
  ]);
  expect(sessions.map((s) => [s.userName, s.lines])).toEqual([
    ["Anna Kowalska", [{ title: "Zakończony trening: Trening A", detail: "1 ćwiczenie, 2 serie" }]],
    ["Jan Nowak", [{ title: "Zmiany w treningu", detail: "1 ćwiczenie, 1 seria" }]],
    ["Anna Kowalska", [{ title: "Logowanie", detail: undefined }]],
  ]);
  expect(sessions[0]!.steps.map((s) => [s.title, s.detail])).toEqual([
    ["Otwarta aplikacja", undefined],
    ["Rozpoczęty trening: Trening A", undefined],
    ["Przysiad", "60 kg × 10 powt.  ·  62,5 kg × 8 powt."],
    ["Zakończony trening: Trening A", undefined],
  ]);
});

it("says the same change once with how many times", () => {
  expect(sessionsOf([at("10:02", "plan.update", { name: "FBW" }), at("10:01", "plan.update", { name: "FBW" })])[0]!.lines).toEqual([{ title: "Zmieniony plan: FBW (2 razy)" }]);
});
