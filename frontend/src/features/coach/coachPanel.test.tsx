// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiResponseError, OfflineError } from "@/utils/account";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { hasUnsavedForm } from "@/utils/leaveGuard";
import { CoachPanel } from "./CoachPanel";
import { BecomeCoachRow } from "./BecomeCoachRow";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
const ex = (id: string, name: string, creatorId: string | null = null) => ({ id, name, muscleGroups: ["BACK"], muscles: [], creator: creatorId ? { id: creatorId } : null, creatorUserId: creatorId });
const plan = (id: string, over: object, exercises: [string, string][]) => ({
  id, shortName: null, creatorUserId: "ola", isPublic: false, isFavorite: false, currentVersion: 2, createdAt: "", updatedAt: `2026-12-20T10:00:0${id.length}.000Z`, dayOptional: false,
  items: exercises.map(([exerciseId, name], orderInPlan) => ({ id: `${id}-${exerciseId}`, exerciseId, orderInPlan, exercise: ex(exerciseId, name), alternativeExerciseIds: [], supersetGroup: null })),
  ...over,
});
const day = (id: string, dayName: string, dayOrder: number, exercises: [string, string][], over = {}) =>
  plan(id, { name: `FBW - ${dayName}`, programId: "fbw", programName: "FBW", dayName, dayOrder, ...over }, exercises);
const data = vi.hoisted(() => ({ exercises: [] as unknown[], stats: [], workouts: [], plans: [] as unknown[], isLoading: false, isOnline: true }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "coach", firstName: "Mateusz", lastName: "Kowal" } }) }));

let server: { plans: unknown[]; activePlanKey: string | null; exercises: unknown[]; changedByClient: Record<string, string> };
let clients: unknown[];
let calls: [string, string, unknown][];
let publish: () => Promise<unknown>;
let workouts: () => Promise<unknown>;

beforeEach(() => {
  localStorage.clear();
  data.exercises = [ex("s", "Przysiad"), ex("b", "Wyciskanie"), ex("mine", "Tajne trenera", "coach")];
  data.plans = [];
  data.isOnline = true;
  clients = [{ linkId: "l1", userId: "ola", firstName: "Ola", lastName: "Nowak", lastWorkoutAt: new Date().toISOString(), recentWorkouts: [new Date().toISOString()], activePlanName: "FBW" }];
  server = {
    plans: [plan("solo", { name: "Solo", programId: null }, [["b", "Wyciskanie"]]), day("d1", "A", 0, [["s", "Przysiad"]]), day("d2", "B", 1, [["b", "Wyciskanie"]])],
    activePlanKey: "fbw", exercises: [ex("ola1", "Ćwiczenie Oli", "ola")], changedByClient: { fbw: "2026-12-21T12:00:00.000Z" },
  };
  calls = [];
  publish = async () => ({ planKey: "fbw", version: 3, noticeId: "n" });
  workouts = async () => ({ workouts: [] });
  api.mockImplementation(async (url: string, method: string, body?: unknown) => {
    const path = url.slice(url.indexOf("/api/coach") + 10);
    calls.push([method, path, body]);
    if (path === "/me") return { coach: null, isCoach: true, notices: [] };
    if (path === "/clients") return { clients, invites: [{ id: "i1", expiresAt: "2026-12-29T10:00:00.000Z" }] };
    if (path === "/invites") return { id: "i2", code: "ABCD2345", expiresAt: "2026-12-29T10:00:00.000Z" };
    if (path.endsWith("/plans") && method === "GET") return structuredClone(server);
    if (path.endsWith("/publish")) return publish();
    if (path.endsWith("/workouts")) return workouts();
    return null;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function Host() {
  const { requestLeave, dialog } = useLeaveGuard();
  return (
    <>
      <main><CoachPanel requestLeave={requestLeave} /></main>
      <button onClick={() => requestLeave(() => undefined)}>Wpis w menu</button>
      {dialog}
    </>
  );
}
const openOla = async () => {
  render(<Host />);
  fireEvent.click(await screen.findByRole("button", { name: /Ola Nowak/ }));
  await screen.findByRole("heading", { name: "FBW" });
};
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("[data-plan]") as HTMLElement);
const editFbw = async () => {
  await openOla();
  fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
  await screen.findByLabelText("Nazwa planu");
};
const rename = (value: string) => fireEvent.change(screen.getByLabelText("Nazwa planu"), { target: { value } });
const sendButton = () => screen.getByRole("button", { name: /Wyślij podopiecznemu/ }) as HTMLButtonElement;
const published = () => calls.filter(([, p]) => p.endsWith("/publish")).map(([, , b]) => b as Record<string, unknown>);
const confirmSend = () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Wyślij" }));

describe("Podopieczni", () => {
  it("lists people with their week, active plan and open invitations", async () => {
    render(<Host />);
    const row = await screen.findByRole("button", { name: /Ola Nowak/ });
    expect(row.textContent).toContain("Ostatni trening: dziś");
    expect(row.textContent).toContain("1 trening w tym tygodniu");
    expect(row.textContent).toContain("FBW");
    fireEvent.click(screen.getByRole("button", { name: "Anuluj zaproszenie" }));
    await waitFor(() => expect(calls).toContainEqual(["DELETE", "/links/i1", undefined]));
  });

  it("„Dodaj podopiecznego” gives a code and a link to send", async () => {
    render(<Host />);
    fireEvent.click(await screen.findByRole("button", { name: "Dodaj podopiecznego" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("ABCD2345")).toBeTruthy();
    expect(dialog.getByText(/\/#trener=ABCD2345$/)).toBeTruthy();
  });

  it("offline says so and asks nothing", () => {
    data.isOnline = false;
    render(<Host />);
    expect(screen.getByText("Podopieczni wymagają połączenia z internetem.")).toBeTruthy();
    expect(calls).toEqual([]);
  });

  it("settings lead here", async () => {
    const open = vi.fn();
    render(<BecomeCoachRow onOpen={open} />);
    fireEvent.click(screen.getByRole("button", { name: /Zostań trenerem|Podopieczni/ }));
    expect(open).toHaveBeenCalled();
  });
});

describe("Plany podopiecznego", () => {
  it("the active plan is first, cannot be deleted and shows the trainee's own change", async () => {
    await openOla();
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["FBW", "Solo"]);
    expect(card("FBW").getByText("Aktywny")).toBeTruthy();
    expect(card("FBW").getByText("Zmieniony przez podopiecznego 21 gru")).toBeTruthy();
    expect(card("FBW").queryByRole("button", { name: "Więcej" })).toBeNull();
    fireEvent.click(card("Solo").getByRole("button", { name: "Więcej" }));
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    expect(calls.some(([m]) => m === "DELETE")).toBe(false);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Usuń plan" }));
    await waitFor(() => expect(calls).toContainEqual(["DELETE", "/clients/ola/plans/solo", undefined]));
  });

  it("„Ustaw jako aktywny” works at once", async () => {
    await openOla();
    fireEvent.click(card("Solo").getByRole("button", { name: "Ustaw jako aktywny" }));
    await waitFor(() => expect(calls).toContainEqual(["POST", "/clients/ola/active-plan", { planKey: "solo" }]));
  });

  it("the coach's own plan lists the private exercises to replace before it can be sent", async () => {
    data.plans = [{ ...plan("m", { name: "Mój plan", programId: null, creatorUserId: "coach" }, [["s", "Przysiad"], ["mine", "Tajne trenera"]]) }];
    await openOla();
    fireEvent.click(screen.getByRole("button", { name: "Użyj mojego planu" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Mój plan/ }));
    await screen.findByLabelText("Nazwa planu");
    fireEvent.click(sendButton());
    expect(screen.getByRole("alert").textContent).toBe("Zamień ćwiczenia, których ta osoba nie ma: Tajne trenera");
    fireEvent.click(screen.getAllByRole("button", { name: "Usuń ćwiczenie z planu" })[1]!);
    fireEvent.click(sendButton());
    confirmSend();
    await waitFor(() => expect(published()).toHaveLength(1));
    expect(published()[0]).toMatchObject({ planKey: null, name: "Mój plan", base: [], days: [{ id: null, dayName: null, exerciseIds: ["s"] }] });
  });
});

describe("Edycja planu podopiecznego", () => {
  it("sets and repetitions on a row are the trainee's own settings, saved at once without sending the plan (D-231)", async () => {
    const settings = { hintSettings: { enabled: true, sets: { s: 4 } }, trainingSettings: null, weeklyGoals: null, timedExercises: null };
    const answer = api.getMockImplementation()!;
    api.mockImplementation(async (url: string, method: string, body?: unknown) => {
      if (!url.endsWith("/settings")) return answer(url, method, body);
      calls.push([method, "/settings", body]);
      return settings;
    });
    // The range follows what the trainee usually does, as in their workout.
    workouts = async () => ({ workouts: Array.from({ length: 6 }, (_, n) => ({
      id: `w${n}`, status: "COMPLETED", workoutName: "A", workoutDate: `2026-12-${10 + n}T10:00:00.000Z`, createdAt: `2026-12-${10 + n}T10:00:00.000Z`, durationSeconds: 60,
      items: [{ id: `i${n}`, exerciseId: "s", orderInWorkout: 1, exercise: { id: "s", name: "Przysiad", equipment: "BARBELL", muscleGroups: ["LEGS"] }, sets: [{ id: `x${n}`, setNumber: 1, weight: "40", repetitions: 18 }] }],
    })) });
    await editFbw();
    fireEvent.click(screen.getAllByRole("button", { name: "Edytuj" })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: /^Serie i powtórzenia: 4 × 15-20/, hidden: false }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Co zapisuje w serii")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Więcej serii" }));
    fireEvent.click(dialog.getByRole("button", { name: "Zapisz" }));
    expect(screen.getByRole("button", { name: /^Serie i powtórzenia: 5 × / })).toBeTruthy(); // before the answer
    await waitFor(() => expect(calls).toContainEqual(["PATCH", "/settings", { hintSettings: { sets: { s: 5 } } }]));
    expect(published()).toEqual([]);
    expect(hasUnsavedForm()).toBe(false);
  });

  it("nothing changed: nothing to send", async () => {
    await editFbw();
    expect(sendButton().disabled).toBe(true);
    expect(hasUnsavedForm()).toBe(false);
  });

  it("counts changed days, shows what the trainee will read and sends once", async () => {
    await editFbw();
    fireEvent.click(screen.getAllByRole("button", { name: "Edytuj" })[0]!);
    fireEvent.click(await screen.findByRole("button", { name: "Dodaj ćwiczenie" }));
    const picker = within(screen.getByRole("dialog"));
    expect(picker.getByText("Ćwiczenie Oli")).toBeTruthy();
    expect(picker.queryByText("Tajne trenera")).toBeNull();
    fireEvent.click(picker.getByText("Ćwiczenie Oli"));
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(sendButton().textContent).toContain("1 zmieniony dzień");
    fireEvent.click(sendButton());
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("FBW: wersja 3");
    expect(dialog.textContent).toContain("+ Ćwiczenie Oli");
    confirmSend();
    await screen.findByRole("heading", { name: "Solo" });
    expect(published()).toHaveLength(1);
    expect(published()[0]).toMatchObject({ planKey: "fbw", activate: false, days: [{ id: "d1", exerciseIds: ["s", "ola1"] }, { id: "d2" }] });
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it("the draft survives a reload", async () => {
    await editFbw();
    rename("Siła");
    cleanup();
    await openOla();
    expect(card("FBW").getByText("Niewysłany szkic")).toBeTruthy();
    fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
    expect(((await screen.findByLabelText("Nazwa planu")) as HTMLInputElement).value).toBe("Siła");
  });

  it("leaving asks: keep the draft or send it", async () => {
    await editFbw();
    rename("Siła");
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    fireEvent.click(await screen.findByRole("button", { name: "Zostaw szkic i wyjdź" }));
    expect(await screen.findByText("Niewysłany szkic")).toBeTruthy();
    expect(published()).toEqual([]);
    fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
    fireEvent.click(await screen.findByRole("button", { name: "Wróć" }));
    fireEvent.click(await screen.findByRole("button", { name: "Wyślij i wyjdź" }));
    await waitFor(() => expect(published()).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText("Niewysłany szkic")).toBeNull());
  });

  it("a plan changed meanwhile: load it, or replace it with the coach's version", async () => {
    publish = async () => { throw new ApiResponseError("Plan zmienił się w trakcie edycji", 409); };
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    confirmSend();
    await screen.findByText(/^Plan zmienił się w trakcie edycji/);
    server.plans = [day("d1", "A", 0, [["b", "Wyciskanie"]], { updatedAt: "2026-12-22T11:00:00.000Z", currentVersion: 4 })];
    publish = async () => ({ planKey: "fbw", version: 5, noticeId: "n" });
    fireEvent.click(screen.getByRole("button", { name: "Zastąp moją wersją" }));
    await waitFor(() => expect(published()).toHaveLength(2));
    expect(published()[1]).toMatchObject({ name: "Siła", base: [{ id: "d1", updatedAt: "2026-12-22T11:00:00.000Z" }], days: [{ id: "d1", exerciseIds: ["s"] }, { id: null, dayName: "B" }] });
  });

  it("a plan the trainee deleted: said so, and it can go as a new one or be dropped", async () => {
    publish = async () => { throw new ApiResponseError("Nie znaleziono planu", 404); };
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    server.plans = [];
    confirmSend();
    await screen.findByText(/^Ola nie ma już tego planu/);
    expect(screen.queryByRole("button", { name: "Wczytaj aktualny plan" })).toBeNull();
    publish = async () => ({ planKey: "new", version: 1, noticeId: "n" });
    fireEvent.click(screen.getByRole("button", { name: "Wyślij jako nowy plan" }));
    await screen.findByText("Nowy plan: Siła");
    confirmSend();
    await waitFor(() => expect(published()[1]).toMatchObject({ planKey: null, activate: true, name: "Siła" }));
  });

  it("„Wczytaj aktualny plan” never drops the draft of a plan deleted meanwhile", async () => {
    publish = async () => { throw new ApiResponseError("Plan zmienił się w trakcie edycji", 409); };
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    confirmSend();
    const load = await screen.findByRole("button", { name: "Wczytaj aktualny plan" });
    server.plans = [];
    fireEvent.click(load);
    await screen.findByText(/^Ola nie ma już tego planu/);
    expect(Object.keys(localStorage)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Usuń szkic" }));
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it("a new plan refused for its name is not taken for sent because an equal older one is there", async () => {
    data.plans = [plan("own", { name: "Solo", creatorUserId: "coach", programId: null }, [["b", "Wyciskanie"]])];
    publish = async () => { throw new ApiResponseError("Ta osoba ma już plan o tej nazwie", 400); };
    await openOla();
    fireEvent.click(screen.getByRole("button", { name: "Użyj mojego planu" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Solo" }));
    fireEvent.click(sendButton());
    confirmSend();
    expect((await screen.findByRole("alert")).textContent).toBe("Ta osoba ma już plan o tej nazwie");
    expect(Object.keys(localStorage)).toHaveLength(1);
  });

  it("a browser that cannot keep the draft asks before a reload and never calls a send a save", async () => {
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    await editFbw();
    const reload = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    expect(reload()).toBe(false);
    rename("Siła");
    await waitFor(() => expect(reload()).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    await screen.findByText("Wyjść bez zapisywania? Wpisane dane przepadną.");
    expect(screen.queryByRole("button", { name: "Zapisz i wyjdź" })).toBeNull();
    full.mockRestore();
  });

  it("a day opens at the top and closing it returns to the same place", async () => {
    await editFbw();
    const main = document.querySelector("main")!;
    main.scrollTop = 300;
    fireEvent.scroll(main);
    fireEvent.click(screen.getAllByRole("button", { name: "Edytuj" })[1]!);
    expect(main.scrollTop).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(main.scrollTop).toBe(300);
  });

  it("drafts of people who are no longer trainees are dropped with the list", async () => {
    localStorage.setItem("gymgate_coach_draft:coach:gone:x", "{}");
    localStorage.setItem("gymgate_coach_draft:coach:ola:x", "{}");
    localStorage.setItem("gymgate_coach_draft:other:gone:x", "{}");
    render(<Host />);
    await screen.findByRole("button", { name: /Ola Nowak/ });
    expect(Object.keys(localStorage).sort()).toEqual(["gymgate_coach_draft:coach:ola:x", "gymgate_coach_draft:other:gone:x"]);
  });

  it("„Wczytaj aktualny plan” drops the draft", async () => {
    publish = async () => { throw new ApiResponseError("Plan zmienił się w trakcie edycji", 409); };
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    confirmSend();
    fireEvent.click(await screen.findByRole("button", { name: "Wczytaj aktualny plan" }));
    await waitFor(() => expect((screen.getByLabelText("Nazwa planu") as HTMLInputElement).value).toBe("FBW"));
    expect(sendButton().disabled).toBe(true);
    await waitFor(() => expect(Object.keys(localStorage)).toEqual([])); // an effect drops it, just after the new plan is drawn
  });

  it.each([
    ["the end of the cooperation", new ApiResponseError("Ta osoba nie jest Twoim podopiecznym", 403)],
    ["no connection", new OfflineError()],
  ])("%s keeps the draft and says why", async (_name, error) => {
    publish = async () => { throw error; };
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    confirmSend();
    await waitFor(() => expect(screen.getAllByRole("alert").some((a) => a.textContent === error.message)).toBe(true));
    expect(Object.keys(localStorage)).toEqual(["gymgate_coach_draft:coach:ola:fbw"]);
  });

  it("„Wyślij i wyjdź” to the same screen closes the editor", async () => {
    render(<Host />);
    fireEvent.click(await screen.findByRole("button", { name: /Ola Nowak/ }));
    await screen.findByRole("heading", { name: "FBW" });
    fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
    rename("Siła");
    fireEvent.click(screen.getByText("Wpis w menu"));
    fireEvent.click(await screen.findByRole("button", { name: "Wyślij i wyjdź" }));
    await screen.findByRole("heading", { name: "Solo" });
    expect(published()).toHaveLength(1);
  });

  it("a send whose answer was lost is not sent again", async () => {
    publish = async () => { throw new OfflineError(); };
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    const lost = api.getMockImplementation()!;
    api.mockImplementation(async (url: string, method: string, body?: unknown) => {
      if (method === "GET" && url.endsWith("/plans")) throw new OfflineError();
      return lost(url, method, body);
    });
    confirmSend();
    await screen.findByRole("alert");
    // The server had saved it: the same plan is there under a new time.
    api.mockImplementation(lost);
    server.plans = [day("d1", "A", 0, [["s", "Przysiad"]], { programName: "Siła", updatedAt: "2026-12-22T11:00:00.000Z" }), day("d2", "B", 1, [["b", "Wyciskanie"]], { programName: "Siła", updatedAt: "2026-12-22T11:00:00.000Z" })];
    publish = async () => { throw new ApiResponseError("Plan zmienił się w trakcie edycji", 409); };
    fireEvent.click(sendButton());
    confirmSend();
    expect(await screen.findByRole("heading", { name: "Siła" })).toBeTruthy();
    expect(screen.queryByText("Plan się zmienił")).toBeNull();
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it("„Odrzuć zmiany” brings back the plan as the trainee has it", async () => {
    await editFbw();
    fireEvent.click(screen.getAllByRole("button", { name: "Więcej" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Usuń dzień" }));
    expect(screen.getAllByRole("button", { name: "Edytuj" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Odrzuć zmiany" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Odrzuć zmiany" }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Edytuj" })).toHaveLength(2));
    await waitFor(() => expect(Object.keys(localStorage)).toEqual([])); // an effect drops it, just after the plan is drawn
  });

  it("a send refused while a day is open shows the reason", async () => {
    publish = async () => { throw new ApiResponseError("Plan zmienił się w trakcie edycji", 409); };
    render(<Host />);
    fireEvent.click(await screen.findByRole("button", { name: /Ola Nowak/ }));
    await screen.findByRole("heading", { name: "FBW" });
    fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Edytuj" })[0]!);
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Góra" } });
    fireEvent.click(screen.getByText("Wpis w menu"));
    fireEvent.click(await screen.findByRole("button", { name: "Wyślij i wyjdź" }));
    expect(await screen.findByText("Plan się zmienił")).toBeTruthy();
  });

  it("alternatives the trainee does not have are named, not dropped silently", async () => {
    const own = plan("m", { name: "Mój plan", programId: null, creatorUserId: "coach" }, [["s", "Przysiad"]]);
    own.items[0]!.alternativeExerciseIds = ["mine", "b"] as never;
    data.plans = [own];
    await openOla();
    fireEvent.click(screen.getByRole("button", { name: "Użyj mojego planu" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Mój plan/ }));
    expect(await screen.findByText("Bez alternatyw, których ta osoba nie ma: Tajne trenera")).toBeTruthy();
  });

  it("a stored draft loses an alternative the trainee has deleted since, so it can be sent", async () => {
    const plans = server.plans as ReturnType<typeof plan>[];
    plans[1]!.items[0]!.alternativeExerciseIds = ["ola1"] as never;
    await editFbw();
    rename("Siła");
    cleanup();
    server.exercises = [];
    await openOla();
    fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
    fireEvent.click(sendButton());
    confirmSend();
    await waitFor(() => expect(published()).toHaveLength(1));
    expect(published()[0]).toMatchObject({ days: [{ alternatives: { s: [] } }, {}] });
  });

  it("after a send the old plan cannot be edited before the new one is read", async () => {
    await editFbw();
    rename("Siła");
    fireEvent.click(sendButton());
    const base = api.getMockImplementation()!;
    api.mockImplementation((url: string, method: string, body?: unknown) =>
      method === "GET" && url.endsWith("/plans") ? new Promise(() => undefined) : base(url, method, body));
    confirmSend();
    await screen.findByText("Wczytywanie…");
    expect(screen.queryByRole("button", { name: "Edytuj plan" })).toBeNull();
  });
});

describe("Postępy podopiecznego", () => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const session = (id: string, days: number, items: [string, string, string, [number, number][]][]) => ({
    id, status: "COMPLETED", workoutName: `Trening ${id}`, workoutDate: ago(days), createdAt: ago(days), durationSeconds: 3600,
    items: items.map(([exerciseId, name, equipment, sets], orderInWorkout) => ({
      id: `${id}-${exerciseId}`, exerciseId, orderInWorkout,
      exercise: { id: exerciseId, name, equipment, muscleGroups: ["LEGS"], primaryMuscleGroups: ["LEGS"], muscles: [], primaryMuscles: [] },
      sets: sets.map(([weight, repetitions], i) => ({ id: `${id}-${exerciseId}-${i}`, setNumber: i + 1, weight: String(weight), repetitions })),
    })),
  });
  const openProgress = async () => {
    await openOla();
    fireEvent.click(screen.getByRole("button", { name: "Postępy" }));
  };
  beforeEach(() => {
    workouts = async () => ({
      workouts: [
        session("2", 0, [["s", "Przysiad", "BARBELL", [[90, 8], [90, 8]]], ["p", "Podciąganie", "BODYWEIGHT", [[0, 12]]]]),
        session("1", 7, [["s", "Przysiad", "BARBELL", [[80, 10]]], ["p", "Podciąganie", "BODYWEIGHT", [[0, 9]]]]),
      ],
    });
  });

  it("shows workouts per week, exercises with records and the history with sets", async () => {
    await openProgress();
    const weeks = await screen.findByTestId("client-weeks");
    expect(within(weeks).getAllByRole("listitem").slice(0, 2).map((li) => li.getAttribute("data-count"))).toEqual(["1", "1"]);
    expect(screen.getByRole("button", { name: /Przysiad/ }).textContent).toContain("90 kg × 8");
    expect(screen.getByRole("button", { name: /Podciąganie/ }).textContent).toContain("12 powt.");
    const newest = screen.getByText("Trening 2").closest("details")!;
    expect(newest.textContent).toContain("2 × 8 · 90 kg");
    expect(newest.textContent).toContain("1 h");
  });

  it("an exercise opens its records, chart and sessions, and goes back", async () => {
    await openProgress();
    fireEvent.click(await screen.findByRole("button", { name: /Przysiad/ }));
    expect(await screen.findByRole("heading", { name: "Przysiad" })).toBeTruthy();
    expect(screen.getByText("Szac. 1RM")).toBeTruthy();
    expect(screen.getAllByTestId("session-row")).toHaveLength(2);
    expect(screen.getByText(/mogą być inne niż u tej osoby/)).toBeTruthy();
    // The choices of the chart wait behind one button.
    expect(screen.queryByRole("button", { name: "1RM" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
    fireEvent.click(screen.getByRole("button", { name: "1RM" }));
    fireEvent.click(screen.getByRole("button", { name: "3 miesiące" }));
    const first = () => screen.getAllByTestId("session-row")[0]!.textContent;
    const newest = first();
    fireEvent.click(screen.getByRole("button", { name: "Najstarsze" }));
    expect(first()).not.toBe(newest);
    fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Szac. 1RM w czasie")).toBeTruthy();
    expect(screen.getByText("3 miesiące")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    expect(await screen.findByTestId("client-weeks")).toBeTruthy();
  });

  it("an exercise opens at the top and going back returns to the same place", async () => {
    await openProgress();
    const main = document.querySelector("main")!; // the app's only scroller
    main.scrollTop = 640;
    fireEvent.scroll(main);
    fireEvent.click(await screen.findByRole("button", { name: /Przysiad/ }));
    expect(main.scrollTop).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    expect(main.scrollTop).toBe(640);
  });

  it("a bodyweight exercise has reps and added load, never an estimated 1RM", async () => {
    await openProgress();
    fireEvent.click(await screen.findByRole("button", { name: /Podciąganie/ }));
    await screen.findByRole("heading", { name: "Podciąganie" });
    expect(screen.queryByText(/1RM/)).toBeNull();
    expect(screen.getAllByText(/12 powt\./).length).toBeGreaterThan(0);
    expect(screen.getByText("Powtórzenia w czasie")).toBeTruthy();
  });

  it("without workouts says so; a failed load can be tried again", async () => {
    let fail = true;
    workouts = async () => {
      if (fail) throw new OfflineError();
      return { workouts: [] };
    };
    await openProgress();
    await screen.findByRole("alert");
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    expect(await screen.findByText("Ta osoba nie ma jeszcze treningów")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Plan" }));
    expect(await screen.findByRole("heading", { name: "FBW" })).toBeTruthy();
  });

  it("going back finds the history as it was left, with years on the dates", async () => {
    await openProgress();
    const newest = (await screen.findByText("Trening 2")).closest("details")!;
    expect(newest.textContent).toContain(String(new Date().getFullYear()));
    newest.open = true;
    fireEvent.click(screen.getByRole("button", { name: /Przysiad/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Wróć" }));
    expect(screen.getByText("Trening 2").closest("details")!.open).toBe(true);
  });

  it("trying again shows that it is loading", async () => {
    workouts = async () => { throw new OfflineError(); };
    await openProgress();
    await screen.findByRole("alert");
    workouts = () => new Promise(() => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
    expect(screen.getByText("Wczytywanie…")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("an exercise done without weight counts repetitions; added load is named as such", async () => {
    workouts = async () => ({
      workouts: [
        session("2", 0, [["g", "Guma", null as never, [[0, 25]]], ["p", "Podciąganie", "BODYWEIGHT", [[5, 6]]]]),
        session("1", 7, [["g", "Guma", null as never, [[0, 10]]]]),
      ],
    });
    await openProgress();
    const row = await screen.findByRole("button", { name: /Guma/ });
    expect(row.textContent).toContain("25 powt.");
    fireEvent.click(row);
    expect(await screen.findByText("Powtórzenia w czasie")).toBeTruthy();
    expect(screen.queryByText(/1RM|wagi ciała/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Wróć" }));
    fireEvent.click(screen.getByRole("button", { name: /Podciąganie/ }));
    fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
    fireEvent.click(await screen.findByRole("button", { name: "Dołożony ciężar" }));
    expect(screen.getByText("Dołożony ciężar w czasie")).toBeTruthy();
  });

  it("sends nothing but reads", async () => {
    await openProgress();
    await screen.findByTestId("client-weeks");
    expect(calls.every(([method]) => method === "GET")).toBe(true);
  });
});
