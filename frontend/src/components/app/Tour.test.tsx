// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BottomNavigation } from "@/components/navigation/BottomNavigation";
import type { TabType } from "@/types";
import { TOUR_TOPICS, type TourContext } from "@/utils/tour";
import { Tour } from "./Tour";
import { useTour } from "./useTour";

const fresh: TourContext = { place: "home", finished: false, hasPlan: false, started: false, active: false, exercises: 0, sets: 0 };

const startWorkout = vi.fn();
function App({ context = fresh, first = "home" }: { context?: TourContext; first?: TabType }) {
  const [tab, setTab] = useState<TabType>(first);
  const place = context.place === "workout" ? "workout" : tab === "menu" ? "settings" : tab === "clients" ? "tab" : tab;
  const tour = useTour("u1", { ...context, place }, setTab, startWorkout);
  return (
    <>
      <p data-testid="tab">{tab}</p>
      {tab === "home" && !context.hasPlan && <button data-tour="plan">Dobierz plan</button>}
      {tab === "plans" && <button data-tour="ready">Gotowe · 6</button>}
      {tab === "plans" && <button data-tour="match">Dobierz plan do mnie</button>}
      {tab === "trainings" && <button data-tour="stats" onClick={() => setTab("stats")}>Statystyki</button>}
      {tab === "stats" && <button data-tour="streak">1 tydzień z rzędu</button>}
      {tab === "stats" && <button data-tour="weights">Ciężary na siłowniach</button>}
      {tab === "menu" && <button data-tour="training">Trening</button>}
      {tab === "plans" && <button data-tour="day">Trening A</button>}
      {tab === "plans" && <button data-tour="use">Dodaj do moich planów</button>}
      {tab === "plans" && <button data-tour="create">+ Nowy plan</button>}
      {context.exercises > 0 && <button data-tour="set">Wpisz wynik</button>}
      <BottomNavigation activeTab={tab} onTabChange={setTab} onAddWorkout={startWorkout} />
      {TOUR_TOPICS.map((t) => <button key={t.id} onClick={() => tour.run(t.id)}>{t.label} – samouczek</button>)}
      {tour.step && <Tour step={tour.step} count={tour.count} last={tour.last} onUsed={tour.used} onNext={tour.next} onSkip={tour.skip} />}
    </>
  );
}

const step = () => screen.queryByTestId("tour")?.dataset.step ?? null;
const tap = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const tab = () => screen.getByTestId("tab").textContent;
const old: TourContext = { ...fresh, finished: true, started: true, hasPlan: true };

describe("the guide (ADR 100)", () => {
  beforeEach(() => {
    localStorage.clear();
    startWorkout.mockClear();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top: 700, bottom: 744, left: 100, right: 150, width: 50, height: 44, x: 100, y: 700, toJSON: () => ({}) });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("the lit button works as always and the next one lights up; 'Dalej' presses it for the user", async () => {
    const view = render(<App />);
    expect([step(), tab()]).toEqual(["plans", "home"]);
    await tap("Plany");
    expect([step(), tab()]).toEqual(["exercises", "plans"]);
    await tap("Dalej");
    expect([step(), tab()]).toEqual(["history", "exercises"]);
    await tap("Historia");
    expect([step(), tab()]).toEqual(["home", "trainings"]);
    await tap("Start");
    expect([step(), tab()]).toEqual(["plan", "home"]);
    await tap("Dobierz plan");
    expect(step()).toBeNull();
    view.unmount();
    render(<App />);
    expect(step()).toBeNull();
  });

  it("'Pomiń samouczek' and Escape end all of it", async () => {
    render(<App />);
    await tap("Pomiń samouczek");
    expect(step()).toBeNull();
    cleanup();
    localStorage.clear();
    render(<App />);
    await act(async () => void fireEvent.keyDown(document, { key: "Escape" }));
    expect(step()).toBeNull();
  });

  it("'Historia i postępy' opens Statystyki for the user, 'Podpowiedzi i przerwa' begins in Ustawienia (ADR 116)", async () => {
    render(<App context={old} />);
    await tap("Historia i postępy – samouczek");
    await tap("Historia");
    expect([step(), tab()]).toEqual(["stats", "trainings"]);
    await tap("Dalej");
    expect([step(), tab()]).toEqual(["streak", "stats"]);
    await tap("Dalej");
    await tap("Dalej");
    expect(step()).toBe("home");
    await tap("Podpowiedzi i przerwa – samouczek");
    expect([step(), tab()]).toEqual(["training", "menu"]);
  });

  it("someone who trained before runs a chosen tutorial of the side menu", async () => {
    render(<App context={old} first="menu" />);
    expect(step()).toBeNull();
    await tap("Plany – samouczek");
    expect([step(), tab()]).toEqual(["plans", "home"]);
    await tap("Plany");
    await tap("Gotowe · 6");
    expect(step()).toBe("match");
    await tap("Dalej");
    expect(step()).toBe("day");
    await tap("Dalej"); // presses the day for the user, once
    expect(step()).toBe("use");
    await tap("Dodaj do moich planów");
    expect(step()).toBe("create");
    await tap("Dalej");
    expect(step()).toBe("home");
    expect(screen.queryByRole("button", { name: "Pomiń samouczek" })).toBeNull();
    await tap("Gotowe");
    expect([step(), tab()]).toEqual([null, "home"]);
    await tap("Poznaj aplikację – samouczek");
    for (let i = 0; i < 4; i++) await tap("Dalej");
    expect([step(), tab()]).toEqual(["train", "home"]);
    await tap("Gotowe");
    expect([step(), startWorkout.mock.calls.length]).toEqual([null, 0]);
  });

  it("'Pierwszy trening' leads to a new workout, or to the one in progress", async () => {
    const view = render(<App context={old} />);
    await tap("Pierwszy trening – samouczek");
    expect(step()).toBe("train");
    await tap("Dalej");
    expect([step(), startWorkout.mock.calls.length]).toEqual([null, 1]);
    view.rerender(<App context={{ ...old, active: true }} />);
    await tap("Pierwszy trening – samouczek");
    expect([step(), startWorkout.mock.calls.length]).toEqual([null, 2]);
  });

  it("in a workout it marks the button and leaves the rest of the screen working", async () => {
    render(<App context={{ ...fresh, place: "workout", started: true, active: true, exercises: 1 }} />);
    expect(step()).toBe("set");
    expect(screen.queryByTestId("tour-cover")).toBeNull();
    await tap("Wpisz wynik");
    expect(step()).toBeNull();
  });

  it("scrolls to a button that lies under the bottom bar", async () => {
    const reveal = vi.fn();
    HTMLElement.prototype.scrollIntoView = reveal;
    render(<App context={{ ...fresh, place: "workout", started: true, active: true, exercises: 1 }} />);
    await tap("Pomiń samouczek");
    expect(reveal).toHaveBeenCalledWith({ block: "center" });
  });
});
