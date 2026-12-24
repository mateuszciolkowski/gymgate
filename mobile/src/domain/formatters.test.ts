import { exercisesWord, loggedSetsWord, fmtDate, fmtDayMonth, setsWord, weeksWord } from "./formatters";

describe("plurals (D-17)", () => {
  it("inflects sets and exercises", () => {
    expect([0, 1, 2, 5, 12, 22].map(weeksWord)).toEqual(["tygodni", "tydzień", "tygodnie", "tygodni", "tygodni", "tygodnie"]);
    expect([0, 1, 2, 5, 12, 22].map(setsWord)).toEqual(["serii", "seria", "serie", "serii", "serii", "serie"]);
    expect([1, 2, 5, 22].map(exercisesWord)).toEqual(["ćwiczenie", "ćwiczenia", "ćwiczeń", "ćwiczenia"]);
    expect([0, 1, 3, 9].map(loggedSetsWord)).toEqual(["zalogowanych serii", "zalogowana seria", "zalogowane serie", "zalogowanych serii"]);
  });
});

describe("fmtDate", () => {
  it("has no ' o ' between date and time", () => {
    expect(fmtDate(new Date(2026, 10, 12, 0, 3).toISOString())).not.toMatch(/ o /);
  });
});

describe("fmtDayMonth", () => {
  it("short Polish month without year (chart axis)", () => {
    expect(fmtDayMonth("2026-08-14T12:00:00.000Z")).toBe("14 sie");
    expect(fmtDayMonth("2026-10-25T12:00:00.000Z")).toBe("25 paź");
  });
});
