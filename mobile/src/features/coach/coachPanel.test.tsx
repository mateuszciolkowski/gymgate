import { Alert, Share } from "react-native";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { HttpError, NetworkError } from "@/api/errors";
import { exercises as exerciseRows } from "@/db/schema";
import { createPlan } from "@/db/repositories";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { subscribeToast } from "@/ui/toast";
import { ClientScreen } from "./ClientScreen";
import { ClientsScreen } from "./ClientsScreen";
import { withChange, type PersonSettings, type SettingsChange } from "@/domain/personSettings";

jest.mock("react-native-keyboard-controller", () => jest.requireActual("react-native-keyboard-controller/jest"));
jest.mock("@shopify/flash-list", () => ({ FlashList: jest.requireActual("react-native").FlatList }));
jest.mock("react-native-gesture-handler", () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
const mockStore = new Map<string, string>();
let mockFull = false;
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockStore.get(k) ?? null,
    setItemSync: (k: string, v: string) => {
      if (mockFull) throw new Error("full");
      mockStore.set(k, v);
    },
    removeItemSync: (k: string) => mockStore.delete(k),
    getAllKeysSync: () => [...mockStore.keys()],
  },
}));
let mockUuid = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `new-${++mockUuid}` }));
const mockRouter = { back: jest.fn(), canGoBack: () => true, push: jest.fn(), replace: jest.fn() };
type Prevented = (e: { data: { action: { type: string } }; repeat: () => void }) => void;
/** The guards on screen, the innermost last. */
let mockGuards: { on: boolean; cb: Prevented }[] = [];
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useIsFocused: () => true,
  usePreventRemove: (on: boolean, cb: Prevented) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => {
      const guard = { on, cb };
      mockGuards.push(guard);
      return () => void (mockGuards = mockGuards.filter((g) => g !== guard));
    });
  },
}));
const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn() };
const mockSession = { session: { api: mockApi } };
const mockSync = { offline: false, state: { lastSuccessAt: "t1" }, engine: null };
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null })); // native map
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
  useSession: () => mockSession,
  useSync: () => mockSync,
}));

const plan = (id: string, over: object, exercises: [string, string][]) => ({
  id, shortName: null, creatorUserId: "ola", isPublic: false, isFavorite: false, currentVersion: 2, createdAt: "", updatedAt: `2026-12-20T10:00:0${id.length}.000Z`, dayOptional: false,
  items: exercises.map(([exerciseId, name], orderInPlan) => ({ id: `${id}-${exerciseId}`, exerciseId, orderInPlan, exercise: { id: exerciseId, name, muscleGroups: ["BACK"] }, alternativeExerciseIds: [] as string[], supersetGroup: null })),
  ...over,
});
const day = (id: string, dayName: string, dayOrder: number, exercises: [string, string][], over = {}) =>
  plan(id, { name: `FBW - ${dayName}`, programId: "fbw", programName: "FBW", dayName, dayOrder, ...over }, exercises);

let server: { plans: ReturnType<typeof plan>[]; activePlanKey: string | null; exercises: unknown[]; changedByClient: Record<string, string> };
let calls: [string, string, unknown?][];
let publish: () => Promise<unknown>;
let plansAnswer: () => Promise<unknown>;
let workouts: () => Promise<unknown>;
let settings: PersonSettings;
const CONFLICT = () => new HttpError(409, "Plan zmienił się w trakcie edycji", {});

beforeEach(() => {
  jest.clearAllMocks();
  mockStore.clear();
  mockFull = false;
  mockGuards = [];
  mockSync.offline = false;
  const w = setupWorld();
  mockWorld.ctx = w.ctx;
  seedExercise(w.db, "s", "Przysiad");
  seedExercise(w.db, "b", "Wyciskanie");
  seedExercise(w.db, "mine", "Tajne trenera", w.ctx.userId);
  const olas = { ...w.db.select().from(exerciseRows).all()[0]!, id: "ola1", name: "Ćwiczenie Oli", creatorUserId: "ola" };
  server = {
    plans: [plan("solo", { name: "Solo", programId: null }, [["b", "Wyciskanie"]]), day("d1", "A", 0, [["s", "Przysiad"]]), day("d2", "B", 1, [["b", "Wyciskanie"]])],
    activePlanKey: "fbw", exercises: [olas], changedByClient: { fbw: "2026-12-21T12:00:00.000Z" },
  };
  calls = [];
  publish = async () => ({ planKey: "fbw", version: 3, noticeId: "n" });
  plansAnswer = async () => structuredClone(server);
  workouts = async () => ({ workouts: [] });
  settings = { hintSettings: null, trainingSettings: { plates: true }, weeklyGoals: null, timedExercises: null };
  mockApi.patch.mockImplementation(async (url: string, body: SettingsChange) => {
    calls.push(["PATCH", url, body]);
    settings = withChange(settings, body);
    return { data: structuredClone(settings) };
  });
  const now = new Date().toISOString();
  mockApi.get.mockImplementation(async (url: string) => {
    calls.push(["GET", url]);
    if (url.endsWith("/tips")) return { data: {} };
    if (url.endsWith("/clients"))
      return { data: { clients: [{ linkId: "l1", userId: "ola", firstName: "Ola", lastName: "Nowak", lastWorkoutAt: now, recentWorkouts: [now], activePlanName: "FBW" }], invites: [{ id: "i1", expiresAt: "2026-12-29T10:00:00.000Z" }] } };
    if (url.endsWith("/settings")) return { data: structuredClone(settings) };
    return { data: url.endsWith("/workouts") ? await workouts() : await plansAnswer() };
  });
  mockApi.post.mockImplementation(async (url: string, body?: unknown) => {
    calls.push(["POST", url, body]);
    if (url.endsWith("/invites")) return { data: { id: "i2", code: "ABCD2345", expiresAt: "2026-12-29T10:00:00.000Z" } };
    return { data: url.endsWith("/publish") ? await publish() : null };
  });
  mockApi.delete.mockImplementation(async (url: string) => void calls.push(["DELETE", url]));
});

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const openOla = async () => {
  const view = await renderThemed(<ClientScreen linkId="l1" userId="ola" firstName="Ola" lastName="Nowak" />);
  await screen.findByTestId("client-plan-solo");
  return view;
};
const editFbw = async () => {
  const view = await openOla();
  await press("client-edit-fbw");
  return view;
};
const rename = (value: string) => fireEvent.changeText(screen.getByTestId("client-plan-name"), value);
const planName = () => screen.getByTestId("client-plan-name").props.value as string;
const canSend = () => !screen.getByTestId("client-send").props.accessibilityState?.disabled;
const sendIt = async () => {
  await press("client-send");
  await press("client-send-confirm");
};
const published = () => calls.filter(([, p]) => p.endsWith("/publish")).map(([, , b]) => b as Record<string, unknown>);
/** What the system back button, swipe or a tab in the bar does to the screen. */
const navigate = async (type: "GO_BACK" | "POP_TO") => {
  const guard = mockGuards.findLast((g) => g.on);
  const repeat = jest.fn();
  if (!guard) repeat();
  else await act(async () => guard.cb({ data: { action: { type } }, repeat }));
  return repeat;
};
/** Answers the native question with the button of that text. */
const answer = (text: string) => {
  const spy = jest.spyOn(Alert, "alert").mockImplementation((_t, _m, buttons) => void buttons!.find((b) => b.text === text)!.onPress!());
  return spy;
};
afterEach(() => jest.restoreAllMocks());

describe("Podopieczni", () => {
  it("lists people with their week, active plan and open invitations, and opens one", async () => {
    await renderThemed(<ClientsScreen />);
    const row = await screen.findByTestId("client-ola");
    expect(within(row).getByText("Ola Nowak")).toBeOnTheScreen();
    expect(within(row).getByText("Ostatni trening: dziś · 1 trening w tym tygodniu")).toBeOnTheScreen();
    expect(within(row).getByText("Aktywny plan: FBW")).toBeOnTheScreen();
    await press("client-ola");
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/client", params: { linkId: "l1", userId: "ola", firstName: "Ola", lastName: "Nowak" } });
    await press("invite-cancel-i1");
    expect(calls).toContainEqual(["DELETE", "/api/coach/links/i1"]);
  });

  it("„Dodaj podopiecznego” gives a code and shares a link", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await renderThemed(<ClientsScreen />);
    await screen.findByTestId("client-ola");
    await press("client-add");
    expect(await screen.findByText("ABCD2345")).toBeOnTheScreen();
    await press("invite-share");
    expect(share.mock.calls[0]![0]).toEqual({ message: expect.stringMatching(/^Zostań moim podopiecznym w GymGate: https:.*\/#trener=ABCD2345\nKod do wpisania w aplikacji: ABCD2345$/) });
  });

  it("offline says so and asks nothing", async () => {
    mockSync.offline = true;
    await renderThemed(<ClientsScreen />);
    expect(screen.getByText("Podopieczni wymagają połączenia z internetem.")).toBeOnTheScreen();
    expect(calls).toEqual([]);
  });

  it("a failed list can be tried again", async () => {
    mockApi.get.mockRejectedValueOnce(new NetworkError("x"));
    await renderThemed(<ClientsScreen />);
    await fireEvent.press(await screen.findByText("Spróbuj ponownie"));
    expect(await screen.findByTestId("client-ola")).toBeOnTheScreen();
  });
});

describe("Plany podopiecznego", () => {
  it("the active plan is first, cannot be deleted and shows the trainee's own change", async () => {
    await openOla();
    expect(screen.getAllByTestId(/^client-plan-(fbw|solo)$/).map((n) => n.props.testID)).toEqual(["client-plan-fbw", "client-plan-solo"]);
    const fbw = within(screen.getByTestId("client-plan-fbw"));
    expect(fbw.getByText("Aktywny")).toBeOnTheScreen();
    expect(fbw.getByText("Zmieniony przez podopiecznego 21 gru")).toBeOnTheScreen();
    expect(screen.queryByTestId("client-delete-fbw")).toBeNull();
    await press("client-delete-solo");
    expect(calls.some(([m]) => m === "DELETE")).toBe(false);
    await press("confirm-yes");
    expect(calls).toContainEqual(["DELETE", "/api/coach/clients/ola/plans/solo"]);
  });

  it("„Ustaw jako aktywny” works at once", async () => {
    await openOla();
    await press("client-activate-solo");
    expect(calls).toContainEqual(["POST", "/api/coach/clients/ola/active-plan", { planKey: "solo" }]);
  });

  it("a new plan needs a free name and starts without days", async () => {
    await openOla();
    await press("client-new-plan");
    await fireEvent.changeText(screen.getByTestId("client-new-name"), "fbw");
    await press("client-new-submit");
    expect(screen.getByText("Ta osoba ma już plan o tej nazwie")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("client-new-name"), "Siła");
    await press("client-new-submit");
    expect(planName()).toBe("Siła");
    await press("client-send");
    expect(screen.getByText("Dodaj co najmniej jeden dzień")).toBeOnTheScreen();
  });

  it("the coach's own plan names the private exercises to replace before it can be sent", async () => {
    createPlan(mockWorld.ctx, { name: "Mój plan", exerciseIds: ["s", "mine"], alternatives: { s: ["mine"] }, isPublic: false });
    await openOla();
    await press("client-use-mine");
    await fireEvent.press(screen.getByText("Mój plan"));
    expect(screen.getByText("Bez alternatyw, których ta osoba nie ma: Tajne trenera")).toBeOnTheScreen();
    await press("client-send");
    expect(screen.getByText("Zamień ćwiczenia, których ta osoba nie ma: Tajne trenera")).toBeOnTheScreen();
    await press("plan-row-remove-mine");
    await sendIt();
    await waitFor(() => expect(published()).toHaveLength(1));
    expect(published()[0]).toMatchObject({ planKey: null, name: "Mój plan", base: [], days: [{ id: null, dayName: null, exerciseIds: ["s"], alternatives: { s: [] } }] });
  });

  it("„Zakończ współpracę” asks, ends the link, drops the drafts and leaves", async () => {
    mockStore.set("gymgate_coach_draft:u1:ola:x", "{}");
    await openOla();
    await press("client-end");
    expect(calls.some(([m]) => m === "DELETE")).toBe(false);
    await press("confirm-yes");
    expect(calls).toContainEqual(["DELETE", "/api/coach/links/l1"]);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
});

describe("Edycja planu podopiecznego", () => {
  it("sets and repetitions on a row are the trainee's own settings, saved at once without sending the plan (D-231)", async () => {
    settings = { ...settings, hintSettings: { enabled: true, sets: { s: 4 } } };
    // The range follows what the trainee usually does, as in their workout.
    workouts = async () => ({ workouts: Array.from({ length: 6 }, (_, n) => ({
      id: `w${n}`, status: "COMPLETED", workoutName: "A", workoutDate: `2026-12-${10 + n}T10:00:00.000Z`, createdAt: `2026-12-${10 + n}T10:00:00.000Z`, durationSeconds: 60,
      items: [{ id: `i${n}`, exerciseId: "s", orderInWorkout: 1, exercise: { id: "s", name: "Przysiad", equipment: "BARBELL", muscleGroups: ["LEGS"] }, sets: [{ id: `x${n}`, setNumber: 1, weight: "40", repetitions: 18 }] }],
    })) });
    await editFbw();
    await press("client-day-edit-d1");
    const row = await screen.findByTestId("plan-sets-s");
    expect(row).toHaveTextContent(/^4 × 15-20/);
    await press("plan-sets-s");
    await press("rep-range-sets-5");
    await press("rep-range-save");
    expect(screen.getByTestId("plan-sets-s")).toHaveTextContent(/^5 × /);
    await waitFor(() => expect(calls).toContainEqual(["PATCH", expect.stringContaining("/settings"), { hintSettings: { sets: { s: 5 } } }]));
    expect(calls.filter(([, url]) => url.endsWith("/publish"))).toEqual([]);
  });

  it("nothing changed: nothing to send, and going back asks nothing", async () => {
    const alert = jest.spyOn(Alert, "alert");
    await editFbw();
    expect(canSend()).toBe(false);
    await navigate("GO_BACK");
    expect(await screen.findByTestId("client-plan-solo")).toBeOnTheScreen();
    expect(alert).not.toHaveBeenCalled();
  });

  it("counts changed days, offers only the trainee's exercises, shows the message and sends once", async () => {
    await editFbw();
    await press("client-day-edit-d1");
    await press("plan-add-exercise");
    expect(screen.getByText("Ćwiczenie Oli")).toBeOnTheScreen();
    expect(screen.queryByText("Tajne trenera")).toBeNull();
    await fireEvent.press(screen.getByText("Ćwiczenie Oli"));
    await press("client-day-done");
    expect(screen.getByText("Wyślij podopiecznemu · 1 zmieniony dzień")).toBeOnTheScreen();
    await press("client-send");
    expect(screen.getByText("FBW: wersja 3")).toBeOnTheScreen();
    expect(screen.getByText("+ Ćwiczenie Oli")).toBeOnTheScreen();
    await press("client-send-confirm");
    expect(await screen.findByTestId("client-plan-solo")).toBeOnTheScreen();
    expect(published()).toHaveLength(1);
    expect(published()[0]).toMatchObject({ planKey: "fbw", activate: false, days: [{ id: "d1", exerciseIds: ["s", "ola1"] }, { id: "d2" }] });
    expect([...mockStore.keys()]).toEqual([]);
  });

  it("the system back goes one view up: picker, day, plan", async () => {
    await editFbw();
    await press("client-day-edit-d1");
    await press("plan-alt-add-s");
    expect(screen.getByTestId("picker-search")).toBeOnTheScreen();
    await navigate("GO_BACK");
    expect(screen.getByTestId("client-day-name")).toBeOnTheScreen();
    await navigate("GO_BACK");
    expect(screen.getByTestId("client-plan-name")).toBeOnTheScreen();
  });

  it("days: add, name, mark as extra, delete, reorder", async () => {
    await editFbw();
    await press("client-add-day");
    await fireEvent.changeText(screen.getByTestId("client-day-name"), "C");
    await press("plan-add-exercise");
    await fireEvent.press(screen.getByText("Przysiad"));
    await press("client-day-done");
    await press("client-day-more-d2");
    await press("client-day-optional");
    await press("client-day-more-d1");
    await press("client-day-delete");
    const grips = screen.getAllByLabelText("Przeciągnij aby zmienić kolejność");
    await fireEvent(grips[0]!, "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    await sendIt();
    await waitFor(() => expect(published()).toHaveLength(1));
    expect(published()[0]).toMatchObject({ days: [{ id: null, dayName: "C", exerciseIds: ["s"] }, { id: "d2", dayOptional: true }] });
  });

  it("the draft survives closing the app", async () => {
    const view = await editFbw();
    await rename("Siła");
    await view.unmount();
    await openOla();
    expect(within(screen.getByTestId("client-plan-fbw")).getByText("Niewysłany szkic")).toBeOnTheScreen();
    await press("client-edit-fbw");
    expect(planName()).toBe("Siła");
  });

  it("going back asks: stay, keep the draft or send it", async () => {
    await editFbw();
    await rename("Siła");
    answer("Zostań");
    await navigate("GO_BACK");
    expect(planName()).toBe("Siła");
    answer("Zostaw szkic i wyjdź");
    await navigate("GO_BACK");
    expect(await screen.findByText("Niewysłany szkic")).toBeOnTheScreen();
    expect(published()).toEqual([]);
    await press("client-edit-fbw");
    answer("Wyślij i wyjdź");
    await navigate("GO_BACK");
    await waitFor(() => expect(screen.queryByText("Niewysłany szkic")).toBeNull());
    expect(published()).toHaveLength(1);
  });

  it("while „Wyślij i wyjdź” sends, the editor is covered; a failure says the draft is kept", async () => {
    const toasts: string[] = [];
    const stop = subscribeToast((t) => t && toasts.push(t.message));
    await editFbw();
    await rename("Siła");
    let fail!: (e: Error) => void;
    publish = () => new Promise((_, reject) => (fail = reject));
    answer("Wyślij i wyjdź");
    await navigate("GO_BACK");
    expect(await screen.findByTestId("client-sending")).toBeOnTheScreen();
    await act(async () => fail(new HttpError(500, "HTTP 500", {})));
    expect(screen.queryByTestId("client-sending")).toBeNull();
    expect(planName()).toBe("Siła");
    expect(toasts).toContain("Nie wysłano. Szkic czeka na tym telefonie.");
    stop();
  });

  it("a tab in the bar leaves the panel after the same question, but not when the send was refused", async () => {
    await editFbw();
    await rename("Siła");
    answer("Wyślij i wyjdź");
    publish = async () => { throw CONFLICT(); };
    expect(await navigate("POP_TO")).not.toHaveBeenCalled();
    expect(await screen.findByText("Plan się zmienił")).toBeOnTheScreen();
    answer("Zostaw szkic i wyjdź");
    expect(await navigate("POP_TO")).toHaveBeenCalledTimes(1);
    expect([...mockStore.keys()]).toEqual(["gymgate_coach_draft:u1:ola:fbw"]);
  });

  it("a draft the phone could not store is not promised", async () => {
    mockFull = true;
    await editFbw();
    await rename("Siła");
    const alert = answer("Zostań");
    await navigate("GO_BACK");
    expect(alert.mock.calls[0]![2]!.map((b) => b.text)).toEqual(["Zostań", "Wyjdź bez zapisywania", "Wyślij i wyjdź"]);
  });

  it("a plan changed meanwhile: replace it with the coach's version", async () => {
    publish = async () => { throw CONFLICT(); };
    await editFbw();
    await rename("Siła");
    await sendIt();
    await screen.findByText("Plan się zmienił");
    server.plans = [day("d1", "A", 0, [["b", "Wyciskanie"]], { updatedAt: "2026-12-22T11:00:00.000Z", currentVersion: 4 })];
    publish = async () => ({ planKey: "fbw", version: 5, noticeId: "n" });
    await press("client-conflict-replace");
    await waitFor(() => expect(published()).toHaveLength(2));
    expect(published()[1]).toMatchObject({ name: "Siła", base: [{ id: "d1", updatedAt: "2026-12-22T11:00:00.000Z" }], days: [{ id: "d1", exerciseIds: ["s"] }, { id: null, dayName: "B" }] });
  });

  it("„Wczytaj aktualny plan” drops the draft", async () => {
    publish = async () => { throw CONFLICT(); };
    await editFbw();
    await rename("Siła");
    await sendIt();
    await fireEvent.press(await screen.findByTestId("client-conflict-load"));
    await waitFor(() => expect(planName()).toBe("FBW"));
    expect(canSend()).toBe(false);
    await waitFor(() => expect([...mockStore.keys()]).toEqual([])); // an effect drops it, just after the new plan is drawn
  });

  it("„Wczytaj aktualny plan” never drops the draft of a plan deleted meanwhile", async () => {
    publish = async () => { throw CONFLICT(); };
    await editFbw();
    await rename("Siła");
    await sendIt();
    await screen.findByTestId("client-conflict-load");
    server = { ...server, plans: [] };
    await press("client-conflict-load");
    await screen.findByText(/^Ola nie ma już tego planu/);
    expect(mockStore.size).toBe(1);
    await press("client-gone-delete");
    expect(mockStore.size).toBe(0);
  });

  it("drafts of people who are no longer trainees are dropped with the list", async () => {
    const me = mockWorld.ctx.userId;
    for (const k of [`${me}:gone:x`, `${me}:ola:x`, "other:gone:x"]) mockStore.set(`gymgate_coach_draft:${k}`, "{}");
    await renderThemed(<ClientsScreen />);
    await screen.findByTestId("client-ola");
    expect([...mockStore.keys()]).toEqual([`gymgate_coach_draft:${me}:ola:x`, "gymgate_coach_draft:other:gone:x"]);
  });

  it("a plan the trainee deleted goes as a new one, active again", async () => {
    publish = async () => { throw new HttpError(404, "Nie znaleziono planu", {}); };
    await editFbw();
    await rename("Siła");
    server = { ...server, plans: [server.plans[0]!], activePlanKey: null };
    await sendIt();
    await screen.findByText(/^Ola nie ma już tego planu/);
    expect(screen.queryByTestId("client-conflict-load")).toBeNull();
    publish = async () => ({ planKey: "new", version: 1, noticeId: "n" });
    await press("client-gone-new");
    await fireEvent.press(await screen.findByTestId("client-send-confirm"));
    await waitFor(() => expect(published()).toHaveLength(2));
    expect(published()[1]).toMatchObject({ planKey: null, activate: true, base: [], days: [{ id: null }, { id: null }] });
  });

  it.each([
    ["the end of the cooperation", new HttpError(403, "Ta osoba nie jest Twoim podopiecznym", {}), "Ta osoba nie jest Twoim podopiecznym"],
    ["no connection", new NetworkError("x"), "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie."],
  ])("%s keeps the draft and says why", async (_name, error, text) => {
    publish = async () => { throw error; };
    await editFbw();
    await rename("Siła");
    await sendIt();
    expect(await screen.findByText(text)).toBeOnTheScreen();
    expect([...mockStore.keys()]).toEqual(["gymgate_coach_draft:u1:ola:fbw"]);
  });

  it("a send whose answer was lost is not sent again", async () => {
    await editFbw();
    await rename("Siła");
    publish = async () => {
      server.plans = server.plans.map((p) => ("programName" in p ? { ...p, programName: "Siła", updatedAt: "2026-12-22T11:00:00.000Z" } : p));
      throw new NetworkError("x");
    };
    await sendIt();
    expect(await screen.findByText("Siła")).toBeOnTheScreen(); // the list, with the plan as sent
    expect(published()).toHaveLength(1);
    expect([...mockStore.keys()]).toEqual([]);
  });

  it("„Odrzuć zmiany” brings back the plan as the trainee has it", async () => {
    await editFbw();
    await press("client-day-more-d1");
    await press("client-day-delete");
    expect(screen.queryByTestId("client-day-row-d1")).toBeNull();
    await press("client-discard");
    await press("confirm-yes");
    expect(await screen.findByTestId("client-day-row-d1")).toBeOnTheScreen();
    await waitFor(() => expect([...mockStore.keys()]).toEqual([])); // an effect drops it, just after the plan is drawn
  });

  it("after a send the old plan cannot be edited before the new one is read", async () => {
    await editFbw();
    await rename("Siła");
    plansAnswer = () => new Promise(() => undefined);
    await sendIt();
    expect(await screen.findByText("Wczytywanie…")).toBeOnTheScreen();
    expect(screen.queryByTestId("client-edit-fbw")).toBeNull();
  });
});

describe("Postępy podopiecznego", () => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const session = (id: string, days: number, items: [string, string, string | null, [number, number][]][]) => ({
    id, status: "COMPLETED", workoutName: `Trening ${id}`, workoutDate: ago(days), createdAt: ago(days), durationSeconds: 3600,
    items: items.map(([exerciseId, name, equipment, sets], orderInWorkout) => ({
      id: `${id}-${exerciseId}`, exerciseId, orderInWorkout,
      exercise: { id: exerciseId, name, equipment, muscleGroups: ["LEGS"], primaryMuscleGroups: ["LEGS"], muscles: [], primaryMuscles: [] },
      sets: sets.map(([weight, repetitions], i) => ({ id: `${id}-${exerciseId}-${i}`, setNumber: i + 1, weight: String(weight), repetitions })),
    })),
  });
  const openProgress = async () => {
    await openOla();
    await press("client-view-progress");
  };
  beforeEach(() => {
    workouts = async () => ({
      workouts: [
        session("2", 0, [["s", "Przysiad", "BARBELL", [[90, 8], [90, 8]]], ["p", "Podciąganie", "BODYWEIGHT", [[0, 12]]]]),
        session("1", 7, [["s", "Przysiad", "BARBELL", [[80, 10]]], ["p", "Podciąganie", "BODYWEIGHT", [[0, 9]]]]),
      ],
    });
  });

  it("shows workouts per week, exercises with records and the history with sets, reading only", async () => {
    await openProgress();
    expect((await screen.findAllByTestId("client-week")).map((w) => w.props.accessibilityLabel)).toEqual(["Ten tydzień: 1 trening", expect.stringMatching(/: 1 trening$/)]);
    expect(within(screen.getByTestId("client-exercise-s")).getByText("90 kg × 8")).toBeOnTheScreen();
    expect(within(screen.getByTestId("client-exercise-p")).getByText("12 powt.")).toBeOnTheScreen();
    expect(screen.queryByText("2 × 8 · 90 kg")).toBeNull();
    await press("client-workout-2");
    expect(screen.getByText("2 × 8 · 90 kg")).toBeOnTheScreen();
    expect(calls.every(([method]) => method === "GET")).toBe(true);
  });

  it("an exercise opens its records, chart and sessions; back finds the list as it was left", async () => {
    await openProgress();
    await screen.findByTestId("client-exercise-s");
    await press("client-workout-2");
    await press("client-exercise-s");
    expect(screen.getByText("Szac. 1RM")).toBeOnTheScreen();
    // The choices of the chart wait behind one button.
    expect(screen.queryByTestId("client-metric-e1rm")).toBeNull();
    await press("client-chart-filter");
    await press("client-metric-e1rm");
    await press("client-range-3M");
    expect(screen.queryByTestId("stats-order-asc")).toBeNull(); // the list has no switch of its own here
    await press("client-order-asc");
    expect(screen.getByTestId("client-order-asc")).toBeSelected();
    await press("client-chart-done");
    expect(screen.getByText("Szac. 1RM w czasie")).toBeOnTheScreen();
    expect(screen.getByText("3 miesiące")).toBeOnTheScreen();
    expect(screen.getAllByTestId("stats-session")).toHaveLength(2);
    expect(screen.getByText(/mogą być inne niż u tej osoby/)).toBeOnTheScreen();
    await navigate("GO_BACK");
    expect(screen.queryByText("Szac. 1RM")).toBeNull();
    expect(screen.getByText("2 × 8 · 90 kg")).toBeOnTheScreen();
  });

  it("a bodyweight exercise has reps, never an estimated 1RM", async () => {
    await openProgress();
    await fireEvent.press(await screen.findByTestId("client-exercise-p"));
    expect(screen.queryByText(/1RM/)).toBeNull();
    expect(screen.getByText("Powtórzenia w czasie")).toBeOnTheScreen();
  });

  it("without workouts says so; a failed load can be tried again", async () => {
    workouts = async () => { throw new NetworkError("x"); };
    await openProgress();
    const again = await screen.findByText("Spróbuj ponownie");
    workouts = async () => ({ workouts: [] });
    await fireEvent.press(again);
    expect(await screen.findByText("Ta osoba nie ma jeszcze treningów")).toBeOnTheScreen();
    await press("client-view-plan");
    expect(await screen.findByTestId("client-plan-fbw")).toBeOnTheScreen();
  });
});

describe("Ustawienia podopiecznego (ADR 174)", () => {
  const isOn = (id: string) => screen.getByTestId(id).props.accessibilityState.checked as boolean;
  const sent = () => calls.filter(([m]) => m === "PATCH").map(([, , body]) => body as SettingsChange);
  const openSettings = async () => {
    await openOla();
    await press("client-view-settings");
    await screen.findByTestId("client-reserve");
  };

  it("shows what the person has; every tap is saved at once and sends only itself", async () => {
    await openSettings();
    expect([isOn("client-plates"), isOn("client-reserve")]).toEqual([true, false]);
    await press("client-hints");
    await press("client-rules");
    await press("client-common-range-6-8");
    await press("client-rest");
    await press("client-rest-seconds-120");
    await press("client-goal-3");
    await waitFor(() => expect(sent()).toHaveLength(5));
    expect(sent().slice(0, 4)).toEqual([{ hintSettings: { enabled: true } }, { hintSettings: { commonRange: { repMin: 6, repMax: 8 } } }, { trainingSettings: { restEnabled: true } }, { trainingSettings: { restSeconds: 120 } }]);
    expect(sent()[4]!.weeklyGoals).toMatchObject([{ week: 0, goal: 1 }, { goal: 3 }]);
    expect(isOn("client-hints")).toBe(true);
  });

  it("a change that was not saved goes back to what the person has, and says so", async () => {
    const toasts: string[] = [];
    const stop = subscribeToast((t) => void (t && toasts.push(typeof t === "string" ? t : t.message)));
    await openSettings();
    mockApi.patch.mockRejectedValueOnce(new HttpError(403, "Ta osoba nie jest Twoim podopiecznym", {}));
    await press("client-reserve");
    await waitFor(() => expect(toasts).toContain("Nie zapisano. Ta osoba nie jest Twoim podopiecznym"));
    await waitFor(() => expect(isOn("client-reserve")).toBe(false));
    stop();
  });

  it("weight and gym: without the consent a note, with it both are changed in place (ADR 175)", async () => {
    await openSettings();
    expect(screen.getByText(/Wagi i siłowni nie widzisz/)).toBeOnTheScreen();
    expect(screen.queryByTestId("client-weight")).toBeNull();
    await screen.unmount();

    settings = { ...settings, gym: { defaultGym: null, own: [{ id: "own", name: "Piwnica Oli" }] }, bodyWeights: [{ date: "2026-12-01", kg: 81.5 }, { date: "2026-12-08", kg: 80 }] };
    await openSettings();
    expect(screen.getByText("80 kg, 08.12.2026")).toBeOnTheScreen();
    await press("client-weight");
    await press("client-weight-2026-12-01");
    await fireEvent.changeText(screen.getByTestId("client-weight-input"), "8");
    await press("client-weight-save");
    expect(screen.getByText("Podaj wagę od 20 do 400 kg (co 0,1 kg)")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("client-weight-input"), "82,3");
    await press("client-weight-save");
    await waitFor(() => expect(sent()).toEqual([{ bodyWeight: { date: "2026-12-01", kg: 82.3 } }]));
    await press("client-weight-delete-2026-12-08");
    expect(screen.queryByTestId("client-weight-2026-12-08")).toBeNull();
    await press("undo-toast-undo");
    expect(screen.getByTestId("client-weight-2026-12-08")).toBeOnTheScreen();

    await press("client-gym");
    expect(screen.queryByTestId("gym-add")).toBeNull();
    await press("gym-own");
    await waitFor(() => expect(sent().at(-1)).toEqual({ defaultGymId: "own" }));
    expect(screen.getByText("Piwnica Oli")).toBeOnTheScreen(); // named in the closed row
    expect(screen.queryByTestId("gym-search")).toBeNull();
  });

  it("one exercise under „Postępy”: read when it opens, the default takes the own choice away", async () => {
    settings.hintSettings = { enabled: true, sets: { s: 5 } };
    workouts = async () => ({ workouts: [{ id: "w", status: "COMPLETED", workoutName: "A", workoutDate: new Date().toISOString(), createdAt: new Date().toISOString(), durationSeconds: 60, items: [{ id: "i", exerciseId: "s", orderInWorkout: 1, exercise: { id: "s", name: "Przysiad", equipment: "BARBELL", muscleGroups: ["LEGS"], primaryMuscleGroups: [], muscles: [], primaryMuscles: [] }, sets: [{ id: "x", setNumber: 1, weight: "80", repetitions: 8 }] }] }] });
    await openOla();
    await press("client-view-progress");
    await fireEvent.press(await screen.findByTestId("client-exercise-s"));
    expect(calls.some(([, url]) => url.endsWith("/settings"))).toBe(false);
    await press("client-exercise-settings");
    await screen.findByTestId("client-exercise-sets");
    await press("client-exercise-sets-3");
    await press("client-exercise-range-8-12");
    await press("client-exercise-hints");
    await press("client-measure-time");
    await waitFor(() => expect(sent()).toEqual([{ hintSettings: { sets: { s: null } } }, { hintSettings: { ranges: { s: { repMin: 8, repMax: 12 } } } }, { hintSettings: { muted: { s: true } } }, { exerciseTimed: { exerciseId: "s", timed: true } }]));
    expect(screen.queryByTestId("client-exercise-range")).toBeNull();
  });
});

describe("a message for the next workout (ADR 177)", () => {
  it("sends the weight, the repetitions and own words, and takes them back", async () => {
    workouts = async () => ({ workouts: [{ id: "w", status: "COMPLETED", workoutName: "A", workoutDate: "2026-12-20T10:00:00.000Z", createdAt: "2026-12-20T10:00:00.000Z", durationSeconds: 60, items: [{ id: "i", exerciseId: "s", orderInWorkout: 1, exercise: { id: "s", name: "Przysiad", equipment: "BARBELL", muscleGroups: ["LEGS"], primaryMuscleGroups: [], muscles: [], primaryMuscles: [] }, sets: [{ id: "x", setNumber: 1, weight: "80", repetitions: 8 }] }] }] });
    mockApi.put.mockImplementation(async (_url: string, tip: { note: string | null }) => ({ data: tip.note ? { s: { ...tip, at: new Date().toISOString() } } : {} }));
    await openOla();
    await press("client-view-progress");
    await fireEvent.press(await screen.findByTestId("client-exercise-s"));
    await waitFor(() => expect(screen.getByTestId("client-tip-open")).toBeEnabled());
    await press("client-tip-open");
    expect(screen.getByText(/^Ostatnio 80\skg\s×\s8$/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("client-tip-weight"), "0");
    await press("client-tip-send");
    expect(screen.getByText("Podaj ciężar większy od 0 i całą liczbę powtórzeń")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("client-tip-weight"), "82,5");
    await fireEvent.changeText(screen.getByTestId("client-tip-reps"), "6");
    await fireEvent.changeText(screen.getByTestId("client-tip-note"), "Kolana na zewnątrz");
    await press("client-tip-send");
    expect(await screen.findByTestId("client-tip-waiting")).toHaveTextContent(/82,5\skg\s×\s6.*Kolana na zewnątrz/);
    expect(mockApi.put).toHaveBeenLastCalledWith(expect.stringMatching(/\/tips\/s$/), { weight: 82.5, reps: 6, note: "Kolana na zewnątrz" });
    await press("client-tip-waiting");
    await press("client-tip-undo");
    expect(await screen.findByTestId("client-tip-open")).toBeOnTheScreen();
    expect(mockApi.put).toHaveBeenLastCalledWith(expect.anything(), { weight: null, reps: null, note: null });
  });
});

describe("Użyj mojego planu", () => {
  it("a plan refused for its name is not taken for sent because an equal older one is there", async () => {
    createPlan(mockWorld.ctx, { name: "Solo", exerciseIds: ["b"], isPublic: false });
    publish = async () => { throw new HttpError(400, "Ta osoba ma już plan o tej nazwie", {}); };
    await openOla();
    await press("client-use-mine");
    await fireEvent.press((await screen.findAllByText("Solo")).at(-1)!); // the trainee's own card has the same name
    await sendIt();
    expect(await screen.findByText("Ta osoba ma już plan o tej nazwie")).toBeOnTheScreen();
    expect(mockStore.size).toBe(1);
  });
});
