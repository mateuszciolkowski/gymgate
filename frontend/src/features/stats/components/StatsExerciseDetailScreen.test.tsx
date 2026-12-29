// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StatsExerciseDetailScreen } from "./StatsExerciseDetailScreen";

// A plank measured in time (ADR 128): one old workout with repetitions, two with seconds.
const plank = (id: string, day: string, sets: object[]) => ({ id, status: "COMPLETED", workoutDate: day, createdAt: day, items: [{ exerciseId: "plank", sets }] });
const set = (weight: string, repetitions: number, setNumber: number) => ({ weight, repetitions, setNumber });
const workout = (id: string, workoutDate: string, status: string, sets: ReturnType<typeof set>[]) => ({
  id, status, workoutDate, createdAt: workoutDate, items: [{ exerciseId: "ex1", sets }],
});
const workouts = [
  workout("w1", "2026-03-01T12:00:00.000Z", "COMPLETED", [set("100", 5, 1), set("80", 10, 2)]),
  workout("w2", "2026-03-08T12:00:00.000Z", "COMPLETED", [set("60", 12, 1)]),
  workout("w3", "2026-03-09T12:00:00.000Z", "DRAFT", [set("200", 10, 1)]),
  // Bodyweight exercises (ADR 039): the weight is the added load.
  { ...workout("b1", "2026-03-01T12:00:00.000Z", "COMPLETED", [set("0", 8, 1)]), items: [{ exerciseId: "pu", sets: [set("0", 8, 1)] }] },
  { ...workout("b2", "2026-03-08T12:00:00.000Z", "COMPLETED", []), items: [{ exerciseId: "pu", sets: [set("10", 8, 1), set("0", 12, 2)] }] },
  plank("p0", "2026-03-01T12:00:00.000Z", [{ weight: "0", repetitions: 45, setNumber: 1 }]),
  plank("p1", "2026-03-05T12:00:00.000Z", [{ weight: "0", repetitions: 0, durationSeconds: 75, setNumber: 1 }]),
  plank("p2", "2026-03-08T12:00:00.000Z", [{ weight: "0", repetitions: 0, durationSeconds: 60, setNumber: 1 }]),
  { ...workout("b3", "2026-03-08T12:00:00.000Z", "COMPLETED", []), items: [{ exerciseId: "dip", sets: [set("0", 8, 1), set("0", 12, 2)] }] },
];

const exercises = [
  { id: "ex1", name: "Wyciskanie", muscleGroups: ["CHEST", "TRICEPS"], primaryMuscleGroups: ["CHEST"], description: "Łopatki ściągnięte", creatorUserId: "u1", photos: [], familyId: "bench", equipment: "FREE_WEIGHT" },
  { id: "ex3", name: "Wyciskanie na maszynie", muscleGroups: ["CHEST"], muscles: ["CHEST", "FRONT_DELTS", "TRICEPS"], primaryMuscles: ["CHEST"], familyId: "bench", equipment: "MACHINE", photos: [] },
  { id: "ex4", name: "Cudze wyciskanie", muscleGroups: ["CHEST"], familyId: "bench", creator: { id: "u2" }, photos: [] },
  { id: "ex2", name: "Przysiad", muscleGroups: ["QUADS"], primaryMuscleGroups: ["QUADS"], description: null, creatorUserId: null, photos: [] },
  { id: "ex5", name: "Rozpiętki", muscleGroups: ["CHEST"], photos: [] },
  { id: "pu", name: "Podciąganie", muscleGroups: ["BACK"], equipment: "BODYWEIGHT", photos: [] },
  { id: "plank", name: "Plank", muscleGroups: ["ABS"], equipment: "BODYWEIGHT", timed: true, photos: [] },
  { id: "dip", name: "Pompki na poręczach", muscleGroups: ["TRICEPS"], equipment: "BODYWEIGHT", photos: [] },
];
const auth: { user: { id: string; isAdmin: boolean; bodyWeights?: Array<{ date: string; kg: number }> } } = { user: { id: "u1", isAdmin: false } };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
// Gyms and machines of the "Maszyny" tests (#304); empty elsewhere.
const machineWorld: { gyms: Array<{ id: string; name: string }>; machines: Array<{ id: string; gymId: string; name: string }> } = { gyms: [], machines: [] };
vi.mock("@/utils/gyms", () => ({ useGyms: () => machineWorld.gyms }));
vi.mock("@/utils/gymMachines", () => ({ useGymMachines: () => machineWorld.machines }));
vi.mock("@/contexts/data", () => ({
  useData: () => ({ workouts, exercises }),
  useStatsData: () => ({
    // Stale server row (before w2 synced): the tiles must come from the workouts on the device.
    stats: [{ exerciseId: "ex1", maxWeight: "90", maxWeightReps: 3, totalWorkouts: 1, lastWeight: "90", lastReps: 3, exercise: { name: "Wyciskanie" } }],
    getExerciseProgression: () => Promise.resolve({ exerciseId: "ex1", metric: "maxSetWeight", points: [] }),
  }),
}));

// jsdom has no PointerEvent; testing-library would then dispatch a plain Event without coordinates.
if (!("PointerEvent" in window)) {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "";
    }
  }
  Object.defineProperty(window, "PointerEvent", { value: PointerEventPolyfill, configurable: true });
}

describe("StatsExerciseDetailScreen", () => {
  it("shows main and secondary muscles, the description, and 'Edytuj' for the author", () => {
    const onEdit = vi.fn();
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} onEdit={onEdit} />);
    expect(screen.getByTestId("exercise-main-groups").textContent).toBe("Główne · KlatkaKlatka (środek)");
    expect(screen.getByTestId("exercise-secondary-groups").textContent).toBe("Pomocnicze · TricepsTrójgłowy, głowa długaTrójgłowy, głowa bocznaTrójgłowy, głowa przyśrodkowa");
    // The description sits in the name column, above the series tiles.
    const description = screen.getByText("Łopatki ściągnięte");
    expect(description.compareDocumentPosition(screen.getByTestId("exercise-rep-range")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Edytuj ćwiczenie"));
    expect(onEdit).toHaveBeenCalledWith(exercises[0]);
  });

  it("hero card: name, equipment and detailed muscles at once, no 'Szczegóły' toggle (#304)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex3" onBack={() => {}} />);
    expect(screen.getByRole("heading", { name: "Wyciskanie na maszynie" })).toBeTruthy();
    expect(screen.getByText("Maszyna")).toBeTruthy();
    expect(screen.getByTestId("exercise-main-groups").textContent).toBe("Główne · KlatkaKlatka (środek)");
    expect(screen.getByTestId("exercise-secondary-groups").textContent).toBe("Pomocnicze · Barki, TricepsPrzód barkówTrójgłowy, głowa długaTrójgłowy, głowa bocznaTrójgłowy, głowa przyśrodkowa");
    expect(screen.queryByRole("button", { name: "Szczegóły" })).toBeNull();
  });

  it("the switch at the chart shows tiles, chart and history in lb and back (ADR 086)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    const unit = within(screen.getByRole("group", { name: "Jednostka statystyk" }));
    expect(screen.getByTestId("chart-latest").textContent).toBe("60 kg");
    fireEvent.click(unit.getByRole("button", { name: "Funty" }));
    expect(screen.getByTestId("chart-latest").textContent).toBe("132,3 lb");
    expect(screen.getByRole("region", { name: "Osiągnięcia" }).textContent).toContain("Maks. ciężar220,5 lb");
    expect(screen.getByRole("region", { name: "Historia" }).textContent).toContain("220,5 lb × 5");
    expect(screen.getByRole("region", { name: "Trend" }).textContent).not.toContain(" kg");
    fireEvent.click(unit.getByRole("button", { name: "Kilogramy" }));
    expect(screen.getByTestId("chart-latest").textContent).toBe("60 kg");
  });

  it("an exercise measured in time shows its longest time and a chart of times, the old repetitions stay in the history (ADR 128)", () => {
    render(<StatsExerciseDetailScreen exerciseId="plank" onBack={() => {}} />);
    expect(screen.getByRole("region", { name: "Osiągnięcia" }).textContent).toBe("Najdłuższy czas1:15Treningi2Ostatnio1:00");
    expect(screen.getByTestId("chart-latest").textContent).toBe("1:00");
    expect(screen.getByRole("region", { name: "Trend" }).textContent).toContain("Najdłuższy czas na treningu");
    expect(screen.queryByRole("button", { name: "1RM" })).toBeNull();
    expect(screen.getByRole("region", { name: "Historia" }).textContent).toContain("45 powt.");
  });

  it("tabs: 'Osiągnięcia' first; a tap selects a tab and scrolls to its page (#304)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Osiągnięcia", "Trend", "Historia", "Wersje"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    const pages = screen.getByTestId("exercise-pages");
    Object.defineProperty(pages, "clientWidth", { value: 300, configurable: true });
    pages.scrollTo = vi.fn();
    fireEvent.click(screen.getByRole("tab", { name: "Historia" }));
    expect(screen.getByRole("tab", { name: "Historia" }).getAttribute("aria-selected")).toBe("true");
    expect(pages.scrollTo).toHaveBeenCalledWith({ left: 600, behavior: "smooth" });
    // The smooth scroll passes the first pages on its way: the tapped tab stays selected, without a flicker.
    for (const left of [4, 200, 450, 600]) {
      pages.scrollLeft = left;
      fireEvent.scroll(pages);
      expect(screen.getByRole("tab", { name: "Historia" }).getAttribute("aria-selected")).toBe("true");
    }
    // A finger that stops the scroll takes over at once.
    fireEvent.click(screen.getByRole("tab", { name: "Osiągnięcia" }));
    fireEvent.touchStart(pages);
    fireEvent.scroll(pages);
    expect(screen.getByRole("tab", { name: "Historia" }).getAttribute("aria-selected")).toBe("true");
    // A swipe: the page under the scroll position becomes the selected tab.
    pages.scrollLeft = 300;
    fireEvent.scroll(pages);
    expect(screen.getByRole("tab", { name: "Trend" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("region", { name: "Historia" }).textContent).toContain("Ostatnie treningi");
  });

  it("'Wersje': visible versions of the family, then alternatives on the same main muscles; each opens (#304)", () => {
    const onOpen = vi.fn();
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} onOpenExercise={onOpen} />);
    const section = screen.getByRole("region", { name: "Inne wersje" });
    expect(section.textContent).toBe("Inne wersjeTen sam ruch na innym sprzęcieWyciskanie na maszynieMaszynaKlatka");
    fireEvent.click(screen.getByRole("button", { name: /Wyciskanie na maszynie/ }));
    expect(onOpen).toHaveBeenCalledWith("ex3");
    // Only "Rozpiętki" shares the main muscle outside the family.
    expect(screen.getByRole("region", { name: "Alternatywy" }).textContent).toBe("AlternatywyInne ćwiczenia na te same mięśnieRozpiętkiKlatka");
    fireEvent.click(screen.getByRole("button", { name: /Rozpiętki/ }));
    expect(onOpen).toHaveBeenCalledWith("ex5");
    cleanup();
    render(<StatsExerciseDetailScreen exerciseId="ex2" onBack={() => {}} />);
    expect(screen.queryByRole("region", { name: "Inne wersje" })).toBeNull();
    expect(screen.getByRole("region", { name: "Wersje" }).textContent).toBe("Brak innych wersji i alternatyw.");
  });

  it("hero tiles take the theme's tile tokens: Serie = tile1, Powtórzenia = tile2, Rodzaj = tile3 (ADR 032)", () => {
    localStorage.removeItem("progression");
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    for (const [n, label] of [[1, "Serie"], [2, "Powtórzenia"], [3, "Rodzaj"]] as const) {
      const tile = screen.getByTestId(`hero-tile-${n}`);
      expect(tile.textContent).toContain(label);
      expect(tile.style.background).toBe(`var(--gg-tile${n}-bg)`);
      expect(tile.style.borderRadius).toBe("var(--gg-radius-tile)");
      const [labelEl, value] = tile.querySelectorAll("p");
      expect((labelEl as HTMLElement).style.color).toBe(`var(--gg-tile${n}-label)`);
      expect((value as HTMLElement).style.color).toBe(`var(--gg-tile${n}-fg)`);
    }
  });

  it("shows the exercise's rep range and saves an own one (#137)", () => {
    localStorage.removeItem("progression");
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    const row = screen.getByTestId("exercise-rep-range");
    expect(row.getAttribute("aria-label")).toBe("Serie i powtórzenia: 3 × 6-8, zmień");
    // About 3 minutes a set of a multi-joint exercise, rest included (#612).
    expect(screen.getByTestId("exercise-time").textContent).toBe("ok. 9 min · 3 serie");
    // Defaults: no "Własne" caption under any tile.
    expect(row.textContent).toBe("Twoje ustawienia treningoweZmieńSerie3Powtórzenia6-8RodzajWielostawowe");
    fireEvent.click(row);
    expect(screen.getByRole("dialog", { name: "Serie i powtórzenia" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Od (powt.)"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Do (powt.)"), { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByTestId("exercise-rep-range").textContent).toBe("Twoje ustawienia treningoweZmieńSerie3Powtórzenia4-6WłasneRodzajWielostawowe");
    expect(JSON.parse(localStorage.getItem("progression") ?? "{}").ranges).toEqual({ ex1: { repMin: 4, repMax: 6 } });
    localStorage.removeItem("progression");
  });

  it("saves an own number of sets; 'Domyślny' clears range and sets (#304)", () => {
    localStorage.removeItem("progression");
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("exercise-rep-range"));
    fireEvent.click(screen.getByLabelText("Więcej serii"));
    fireEvent.click(screen.getByLabelText("Więcej serii"));
    fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByTestId("exercise-rep-range").textContent).toBe("Twoje ustawienia treningoweZmieńSerie5WłasnePowtórzenia6-8RodzajWielostawowe");
    expect(screen.getByTestId("exercise-time").textContent).toBe("ok. 15 min · 5 serii");
    expect(JSON.parse(localStorage.getItem("progression") ?? "{}").sets).toEqual({ ex1: 5 });
    fireEvent.click(screen.getByTestId("exercise-rep-range"));
    fireEvent.click(screen.getByRole("button", { name: "Domyślny" }));
    expect(screen.getByTestId("exercise-rep-range").textContent).toBe("Twoje ustawienia treningoweZmieńSerie3Powtórzenia6-8RodzajWielostawowe");
    expect(JSON.parse(localStorage.getItem("progression") ?? "{}").sets).toEqual({});
    localStorage.removeItem("progression");
  });

  it("built-in exercise never done: no 'Edytuj' for a regular user, one line instead of the stats", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex2" onBack={() => {}} onEdit={vi.fn()} />);
    expect(screen.queryByLabelText("Edytuj ćwiczenie")).toBeNull();
    // Osiągnięcia, Trend and Historia each say so.
    expect(screen.getAllByTestId("exercise-no-history").map((p) => p.textContent)).toEqual(Array(3).fill("Dodaj to ćwiczenie do treningu, a zobaczysz tu rekord i wykres."));
    expect(screen.queryByText("Maks. ciężar")).toBeNull();
  });

  it("lists the last sessions from the workouts on the device (offline), drafts left out", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    // "Ostatnio" tile + session row + the last set in "Na siłowniach" (#351); the server progression mock is empty
    expect(screen.getAllByText("60 kg × 12")).toHaveLength(3);
    expect(screen.getByText("100 kg × 5, 80 kg × 10")).toBeTruthy();
    expect(screen.queryByText("200 kg × 10")).toBeNull(); // draft
  });

  it("stat tiles come from the workouts on the device, not the stale server row", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    const tile = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
    expect(tile("Maks. ciężar")).toBe("100 kg");
    expect(tile("Powt. w rekordzie")).toBe("5");
    expect(tile("Treningi")).toBe("2");
    expect(tile("Ostatnio")).toBe("60 kg × 12");
  });

  it("history row lists the sets of every card when the exercise is in a workout twice", () => {
    const twice = {
      ...workout("w4", "2026-03-10T12:00:00.000Z", "COMPLETED", []),
      items: [
        { exerciseId: "ex1", orderInWorkout: 1, sets: [set("50", 10, 1)] },
        { exerciseId: "ex2", orderInWorkout: 2, sets: [set("70", 5, 1)] },
        { exerciseId: "ex1", orderInWorkout: 3, sets: [set("55", 8, 1)] },
      ],
    };
    workouts.push(twice as never);
    try {
      render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
      expect(screen.getByText("50 kg × 10, 55 kg × 8")).toBeTruthy();
    } finally {
      workouts.pop();
    }
  });

  it("Ostatnie treningi: a timeline by month, identical sets folded, the gym on each session (ADR 064, 084)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getAllByTestId("session-month").length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId("session-gym")).toHaveLength(0);
    cleanup();
    const elsewhere = { ...workout("w9", "2026-03-20T12:00:00.000Z", "COMPLETED", [set("70", 8, 1), set("70", 8, 2)]), gymId: "g9" };
    const home = { ...workout("w8", "2026-03-15T12:00:00.000Z", "COMPLETED", [set("65", 8, 1)]), gymId: "g8" };
    machineWorld.gyms = [{ id: "g9", name: "Zdrofit" }, { id: "g8", name: "Osiedlowa" }];
    workouts.push(home as never, elsewhere as never);
    try {
      render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
      expect(screen.getByText("2 × 8 · 70 kg")).toBeTruthy();
      expect(screen.getAllByTestId("session-gym").map((b) => b.textContent)).toContain("Zdrofit");
    } finally {
      workouts.splice(-2);
      machineWorld.gyms = [];
    }
  });

  it("back button and the history sort are accessible", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByRole("button", { name: "Wróć" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Najnowsze" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Najstarsze" }));
    expect(screen.getByRole("button", { name: "Najstarsze" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the best estimated 1RM tile (draft ignored)", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByText("Szac. 1RM")).toBeTruthy();
    expect(screen.getByText("116,7 kg")).toBeTruthy();
  });

  it("shows the trend tiles: 1RM change, sessions since the record, frequency and last session", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T12:00:00.000Z"));
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByTestId("insight-change4w").textContent).toContain("brak");
    expect(screen.getByTestId("insight-change12w").textContent).toContain("brak");
    expect(screen.getByTestId("insight-since-record").textContent).toContain("1 trening");
    expect(screen.getByTestId("insight-per-week").textContent).toContain("0,5× / tydz.");
    expect(screen.getByTestId("insight-last").textContent).toContain("7 dni temu");
    vi.useRealTimers();
  });

  it("switches the chart metric and its headline value", () => {
    render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
    expect(screen.getByText("Ciężar podnoszony w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("60 kg");
    fireEvent.click(screen.getByRole("button", { name: "1RM" }));
    expect(screen.getByText("Szac. 1RM w czasie")).toBeTruthy();
    expect(screen.getByTestId("chart-latest").textContent).toBe("84 kg");
    expect(screen.queryByRole("button", { name: "Objętość" })).toBeNull();
  });

  describe("chart range and zoom (#124)", () => {
    afterEach(() => vi.useRealTimers());

    it("filters the chart by range and says when the range is empty", () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-04-05T12:00:00.000Z"));
      render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
      expect(screen.getAllByTestId("chart-date")).toHaveLength(4); // "Wszystko": two sessions, four date ticks
      fireEvent.click(screen.getByRole("button", { name: "1M" }));
      expect(screen.getAllByTestId("chart-date")).toHaveLength(1); // only 8 Mar is within 30 days
      vi.setSystemTime(new Date("2026-06-01T12:00:00.000Z"));
      fireEvent.click(screen.getByRole("button", { name: "3M" }));
      fireEvent.click(screen.getByRole("button", { name: "1M" }));
      expect(screen.getByText("Brak treningów w tym okresie")).toBeTruthy();
    });

    it("opens an enlarged chart with point values on tap", () => {
      render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
      expect(screen.getAllByRole("img", { name: "Ciężar podnoszony w czasie" })).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Powiększ wykres: Ciężar podnoszony w czasie" }));
      expect(screen.getAllByRole("img", { name: "Ciężar podnoszony w czasie" })).toHaveLength(2);
      expect(screen.getAllByText("100").length).toBeGreaterThan(0); // value label of the first session
    });

    describe("scrubbing (#152)", () => {
      const chart = () => {
        render(<StatsExerciseDetailScreen exerciseId="ex1" onBack={() => {}} />);
        const svg = screen.getByRole("img", { name: "Ciężar podnoszony w czasie" });
        // 300 x 180 box for a 100 x 60 viewBox: 3 px per unit, no letterboxing.
        svg.getBoundingClientRect = () => ({ left: 10, top: 0, width: 300, height: 180, right: 310, bottom: 180, x: 10, y: 0, toJSON: () => ({}) });
        return svg;
      };

      it("shows the nearest point's date and value while pressed and hides on release", () => {
        const svg = chart();
        expect(screen.queryByTestId("chart-scrub")).toBeNull();
        fireEvent.pointerDown(svg, { pointerId: 1, pointerType: "touch", clientX: 10 + 60 });
        expect(screen.getByTestId("chart-scrub-readout").textContent).toBe("1 mar 2026 · 100 kg");
        fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "touch", clientX: 10 + 270 });
        expect(screen.getByTestId("chart-scrub-readout").textContent).toBe("8 mar 2026 · 60 kg");
        fireEvent.pointerUp(svg, { pointerId: 1, pointerType: "touch" });
        expect(screen.queryByTestId("chart-scrub")).toBeNull();
      });

      it("does not open the enlarged chart after a scrub, and follows a hovering mouse", () => {
        const svg = chart();
        fireEvent.pointerDown(svg, { pointerId: 1, pointerType: "touch", clientX: 70 });
        fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "touch", clientX: 200 });
        fireEvent.pointerUp(svg, { pointerId: 1, pointerType: "touch" });
        fireEvent.click(svg);
        expect(screen.getAllByRole("img", { name: "Ciężar podnoszony w czasie" })).toHaveLength(1);
        fireEvent.pointerMove(svg, { pointerId: 2, pointerType: "mouse", clientX: 70 });
        expect(screen.getByTestId("chart-scrub-readout").textContent).toContain("100 kg");
        fireEvent.pointerLeave(svg, { pointerId: 2, pointerType: "mouse" });
        expect(screen.queryByTestId("chart-scrub")).toBeNull();
      });
    });
  });
});

describe("StatsExerciseDetailScreen machines (#304)", () => {
  const cable = { id: "cable", name: "Wyciąg", muscleGroups: ["BACK"], equipment: "CABLE", photos: [] };
  const onMachine = (id: string, date: string, gymMachineId: string | null, weight: number, usualRatio = false) => ({
    id,
    status: "COMPLETED",
    gymId: "home",
    workoutDate: `${date}T12:00:00.000Z`,
    createdAt: `${date}T12:00:00.000Z`,
    items: [{ exerciseId: "cable", orderInWorkout: 1, gymMachineId, usualRatio, sets: [set(String(weight), 10, 1)] }],
  });
  const original = { workouts: [...workouts], exercises: [...exercises] };
  const use = (rows: ReturnType<typeof onMachine>[]) => {
    workouts.splice(0, workouts.length, ...(rows as never[]));
    exercises.splice(0, exercises.length, cable as never);
    machineWorld.gyms = [{ id: "home", name: "Dom" }];
    machineWorld.machines = [
      { id: "gate", gymId: "home", name: "Brama szeroka" },
      { id: "narrow", gymId: "home", name: "Brama wąska" },
    ];
  };
  afterEach(() => {
    workouts.splice(0, workouts.length, ...original.workouts);
    exercises.splice(0, exercises.length, ...original.exercises);
    machineWorld.gyms = [];
    machineWorld.machines = [];
  });

  it("one machine: no 'Maszyny' tab and the Trend as before", () => {
    use([onMachine("a", "2026-03-01", null, 40), onMachine("b", "2026-03-08", null, 42.5)]);
    render(<StatsExerciseDetailScreen exerciseId="cable" onBack={() => {}} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Osiągnięcia", "Trend", "Historia", "Wersje"]);
    expect(screen.queryByTestId("trend-skipped")).toBeNull();
  });

  it("every session 'same as usual': no 'Maszyny' tab and no crash", () => {
    use([onMachine("a", "2026-03-01", null, 40, true), onMachine("b", "2026-03-08", "gate", 40, true)]);
    render(<StatsExerciseDetailScreen exerciseId="cable" onBack={() => {}} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Osiągnięcia", "Trend", "Historia", "Wersje"]);
  });

  it("cards per machine with their status, and the Trend converted to the usual machine", () => {
    // Standard 30 kg (4 sessions, the usual one); the gate 15 kg next to it 3 times: factor 2, known; the narrow gate
    // far from any standard session: no ratio yet.
    use([
      ...["2026-03-01", "2026-03-22", "2026-04-12", "2026-05-10"].map((d, i) => onMachine(`s${i}`, d, null, 30)),
      ...["2026-03-11", "2026-04-01", "2026-05-20"].map((d, i) => onMachine(`g${i}`, d, "gate", 15)),
      onMachine("n", "2026-01-01", "narrow", 30),
    ]);
    render(<StatsExerciseDetailScreen exerciseId="cable" onBack={() => {}} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Osiągnięcia", "Trend", "Historia", "Wersje", "Maszyny"]);
    const page = screen.getByRole("region", { name: "Maszyny" });
    expect(Array.from(page.querySelectorAll("[data-testid^='machine-card-']")).map((c) => c.getAttribute("data-testid"))).toEqual([
      "machine-card-g:home",
      "machine-card-m:gate",
      "machine-card-m:narrow",
    ]);
    expect(screen.getByTestId("machine-badge-g:home").textContent).toBe("Twoja zwykła");
    expect(screen.getByTestId("machine-badge-m:gate").textContent).toBe("Przełożenie znane");
    expect(screen.getByTestId("machine-badge-m:narrow").textContent).toBe("Przełożenie jeszcze nieznane");
    expect(screen.getByTestId("machine-card-m:gate").textContent).toBe(
      "Brama szeroka · DomPrzełożenie znane≈ 2,0× względem Standardowa · Dom, ±6%Treningi: 3Ostatnio: 15 kg × 10Najlepszy szacowany 1RM: 20 kg30 kg na Standardowa · Dom ≈ 15 kg tutaj",
    );
    expect(screen.getByTestId("machine-card-m:narrow").textContent).not.toContain("tutaj");
    expect(screen.getByTestId("machine-card-g:home").textContent).not.toContain("względem");
    expect(page.textContent).toContain("Przełożenie liczymy z Twoich treningów");

    // The newest session (gate, 15 kg) counts as 30 kg; the unknown machine is shown unconverted as a hollow dot (ADR 037).
    expect(screen.getByTestId("chart-latest").textContent).toContain("30 kg");
    expect(screen.getAllByTestId("chart-unknown-point")).toHaveLength(1);
    expect(screen.getByTestId("trend-unknown").textContent).toBe(
      "Puste kropki: 1 trening na maszynach bez znanego przełożenia, bez przeliczenia (patrz Maszyny).",
    );
    expect(screen.queryByTestId("trend-skipped")).toBeNull();
    // Hovering it (the oldest point, at the left edge) names the machine.
    const svg = screen.getByRole("img", { name: "Ciężar podnoszony w czasie" });
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 180, right: 300, bottom: 180, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "mouse", clientX: 54 });
    expect(screen.getByTestId("chart-scrub-readout").textContent).toBe("1 sty 2026 · 30 kg");
    expect(screen.getByTestId("chart-scrub-unknown").textContent).toBe("Brama wąska · Dom · przelicznik nieznany");
    // Tiles follow the converted line: the record is the first standard session, not the unknown machine's.
    expect(screen.getByTestId("insight-since-record").textContent).toContain("6 treningów");
  });
});

describe("StatsExerciseDetailScreen bodyweight exercise (ADR 039)", () => {
  afterEach(() => {
    cleanup();
    delete auth.user.bodyWeights;
  });
  const tile = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

  it("1RM counts the body weight of the workout's day; record is the heaviest added load", () => {
    auth.user.bodyWeights = [{ date: "2026-03-08", kg: 80 }];
    render(<StatsExerciseDetailScreen exerciseId="pu" onBack={() => {}} />);
    // Epley(80 + 10, 8) = 114
    expect(tile("Szac. 1RM")).toBe("114 kg");
    expect(tile("Rekord")).toBe("+10 kg × 8");
    expect(screen.queryByTestId("body-weight-hint")).toBeNull();
    expect(screen.queryByTestId("body-weight-stale")).toBeNull();
  });

  it("record without an added load reads as reps", () => {
    auth.user.bodyWeights = [{ date: "2026-03-08", kg: 80 }];
    render(<StatsExerciseDetailScreen exerciseId="dip" onBack={() => {}} />);
    expect(tile("Rekord")).toBe("12 powt.");
  });

  it("an empty log: 1RM '—' and a hint that opens Waga", () => {
    const onOpenBodyWeight = vi.fn();
    render(<StatsExerciseDetailScreen exerciseId="pu" onBack={() => {}} onOpenBodyWeight={onOpenBodyWeight} />);
    expect(tile("Szac. 1RM")).toBe("brak");
    fireEvent.click(screen.getByRole("button", { name: "Dodaj wagę ciała, żeby liczyć 1RM" }));
    expect(onOpenBodyWeight).toHaveBeenCalled();
  });

  it("an old body weight for the newest session: a note on how old it is", () => {
    auth.user.bodyWeights = [{ date: "2026-01-01", kg: 80 }];
    render(<StatsExerciseDetailScreen exerciseId="pu" onBack={() => {}} />);
    expect(screen.getByTestId("body-weight-stale").textContent).toBe("1RM liczone z wagi sprzed 66 dni");
  });
});
