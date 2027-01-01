import { setIsCoach } from "./coachStore";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { useState } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { subscribeToast } from "@/ui/toast";
import { HttpError } from "@/api/errors";
import { BecomeCoachRow } from "./BecomeCoachRow";
import { CoachRow } from "./CoachRow";
import { PlanChangedCard, useCoachNews } from "./PlanChangedCard";
import { SettingsChangedCard } from "./SettingsChangedCard";

const mockApi = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() };
const mockSync = { engine: { requestSync: jest.fn() }, state: { status: "idle", lastSuccessAt: "t1" as string | null }, offline: false };
const mockSessionValue = { session: { api: mockApi }, state: { status: "active" } };
jest.mock("@/providers", () => ({ useSession: () => mockSessionValue, useSync: () => mockSync }));
const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const CONSENT = "Mateusz Kowal będzie Twoim trenerem. Zobaczy Twoje plany, treningi, ustawienia treningu, wagę i siłownie. Treningów nie może zmieniać, resztę tak. Dostęp do wagi i siłowni wyłączysz w Ustawieniach.";
const notice = (id: string, version = 3) => ({
  id, coachName: "Mateusz Kowal", planKey: "k", planName: "FBW", kind: "UPDATED", version, activePlanName: null, createdAt: "2026-12-22T10:00:00.000Z",
  changes: { days: [{ name: "Trening A", kind: "changed", renamedFrom: null, added: ["Wiosłowanie"], removed: [], reordered: false, alternativesChanged: false, supersetsChanged: false, optional: null }], daysReordered: false, startsVersion: true },
});
let me: { coach: { linkId: string; name: string; weightAndGym?: boolean } | null; isCoach: boolean; notices: unknown[]; settingsNotices?: unknown[] };

beforeEach(() => {
  jest.clearAllMocks();
  me = { coach: null, isCoach: false, notices: [] };
  const device = new Map<string, string>();
  setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
  Object.assign(mockSync, { offline: false, state: { status: "idle", lastSuccessAt: "t1" } });
  mockApi.get.mockImplementation(async () => ({ data: structuredClone(me) }));
  mockApi.post.mockImplementation(async (path: string) => {
    if (path.endsWith("accept")) me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    return path.includes("/invites/") ? { data: { coachName: "Mateusz Kowal" } } : undefined;
  });
  mockApi.delete.mockImplementation(async () => void (me.coach = null));
});

const openCode = async () => {
  await screen.findByText("Mam kod od trenera");
  await fireEvent.press(screen.getByTestId("settings-coach"));
  await fireEvent.changeText(screen.getByTestId("coach-code"), "abcd2345");
  await fireEvent.press(screen.getByTestId("coach-check"));
};

describe("CoachRow", () => {
  it("a code leads to the consent question; only „Zgadzam się” shares anything", async () => {
    await renderThemed(<CoachRow />);
    await openCode();
    await screen.findByText(CONSENT);
    expect(mockApi.post.mock.calls).toEqual([["/api/coach/invites/preview", { code: "abcd2345" }]]);
    await fireEvent.press(screen.getByTestId("coach-accept"));
    await waitFor(() => expect(mockApi.post).toHaveBeenLastCalledWith("/api/coach/invites/accept", { code: "abcd2345", weightAndGym: true }));
    expect(await screen.findByText("Mateusz Kowal")).toBeOnTheScreen();
  });

  it("a coach accepted or gone elsewhere shows after a sync, and a tap always asks the server", async () => {
    let synced!: () => void;
    const Host = () => {
      const [, setTick] = useState(0);
      synced = () => setTick((n) => n + 1);
      return <CoachRow />;
    };
    await renderThemed(<Host />);
    await screen.findByText("Mam kod od trenera");
    me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    await fireEvent.press(screen.getByTestId("settings-coach"));
    expect(await screen.findByText("Zakończ współpracę")).toBeOnTheScreen();
    expect(screen.queryByTestId("coach-code")).toBeNull();
    me.coach = null;
    mockSync.state = { status: "idle", lastSuccessAt: "t2" };
    await act(async () => synced());
    expect(await screen.findByText("Mam kod od trenera")).toBeOnTheScreen();
  });

  it("a tap before the coach is known waits for the answer", async () => {
    let answer!: () => void;
    mockApi.get.mockImplementationOnce(() => new Promise(() => undefined)); // the first request hangs
    mockApi.get.mockImplementationOnce(() => new Promise((r) => (answer = () => r({ data: structuredClone(me) }))));
    await renderThemed(<CoachRow />);
    expect(screen.queryByText("Mam kod od trenera")).toBeNull();
    await fireEvent.press(screen.getByTestId("settings-coach"));
    expect(screen.queryByTestId("coach-code")).toBeNull();
    await act(async () => answer());
    expect(screen.getByTestId("coach-code")).toBeOnTheScreen();
  });

  it("„Nie teraz” shares nothing", async () => {
    await renderThemed(<CoachRow />);
    await openCode();
    await screen.findByText(CONSENT);
    await fireEvent.press(screen.getByTestId("coach-decline"));
    expect(screen.queryByText(CONSENT)).toBeNull();
    expect(mockApi.post).toHaveBeenCalledTimes(1);
  });

  it("a wrong code shows the server's text and keeps the dialog open", async () => {
    mockApi.post.mockRejectedValueOnce(new HttpError(404, "Kod jest nieprawidłowy albo wygasł", {}));
    await renderThemed(<CoachRow />);
    await openCode();
    expect(await screen.findByText("Kod jest nieprawidłowy albo wygasł")).toBeOnTheScreen();
    expect(screen.getByTestId("coach-code")).toBeOnTheScreen();
  });

  it("„Zakończ współpracę” asks first", async () => {
    me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    await renderThemed(<CoachRow />);
    await screen.findByText("Mateusz Kowal");
    await fireEvent.press(screen.getByTestId("settings-coach"));
    expect(mockApi.delete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("confirm-yes"));
    await waitFor(() => expect(mockApi.delete).toHaveBeenCalledWith("/api/coach/links/l1"));
    expect(await screen.findByText("Mam kod od trenera")).toBeOnTheScreen();
  });

  it("the trainee switches the consent to weight and gym; a refused change goes back (ADR 175)", async () => {
    me.coach = { linkId: "l1", name: "Mateusz Kowal", weightAndGym: false };
    await renderThemed(<CoachRow />);
    const isOn = () => screen.getByTestId("coach-weight-and-gym").props.accessibilityState.checked as boolean;
    await screen.findByTestId("coach-weight-and-gym");
    await fireEvent.press(screen.getByTestId("coach-weight-and-gym"));
    expect(mockApi.patch).toHaveBeenCalledWith("/api/coach/links/l1", { weightAndGym: true });
    expect(isOn()).toBe(true);
    mockApi.patch.mockRejectedValueOnce(new Error("offline"));
    await fireEvent.press(screen.getByTestId("coach-weight-and-gym"));
    await waitFor(() => expect(isOn()).toBe(true));
  });

  it("offline asks nothing of the server and says why", async () => {
    mockSync.offline = true;
    const toasts: string[] = [];
    const stop = subscribeToast((t) => void (t && toasts.push(typeof t === "string" ? t : t.message)));
    await renderThemed(<CoachRow />);
    await fireEvent.press(screen.getByTestId("settings-coach"));
    stop();
    expect(mockApi.get).not.toHaveBeenCalled();
    expect(toasts).toContain("Trener wymaga połączenia z internetem.");
  });
});

describe("„Twój plan się zmienił” on Start (ADR 079)", () => {
  const TITLE = "Twój plan się zmienił";
  let synced!: () => void;
  /** The app's shell asks, the Start tab shows. */
  const Shell = ({ isTraining = false }: { isTraining?: boolean }) => {
    const [, setTick] = useState(0);
    synced = () => setTick((n) => n + 1);
    useCoachNews(isTraining);
    return <PlanChangedCard />;
  };

  it("after a sync a small card; the changes open on demand and „Akceptuj” marks them all read", async () => {
    me.notices = [notice("n2", 4), notice("n1")];
    await renderThemed(<Shell />);
    expect(await screen.findByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText("Mateusz Kowal")).toBeOnTheScreen();
    expect(screen.queryByText("FBW: wersja 4")).toBeNull();
    expect(mockSync.engine.requestSync).toHaveBeenCalled(); // the plans come with the same news
    await fireEvent.press(screen.getByTestId("coach-changes"));
    expect(screen.getByText("FBW: wersja 4")).toBeOnTheScreen();
    expect(screen.getByText("FBW: wersja 3")).toBeOnTheScreen();
    expect(screen.getAllByText("+ Wiosłowanie")).toHaveLength(2);
    await fireEvent.press(screen.getByTestId("coach-accept-change"));
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(mockApi.post).toHaveBeenCalledWith("/api/coach/notices/seen", { ids: ["n2", "n1"] });
  });

  it("changed settings have their own card with the changes in words, and accepting one leaves the other (ADR 174)", async () => {
    me.notices = [notice("n1")];
    me.settingsNotices = [{ id: "s1", coachName: "Mateusz Kowal", createdAt: "", changes: ["reserve", "warmUp", "plates", "restEnabled", "weightTracking"].map((key) => ({ key, before: null, after: true })) }];
    await renderThemed(<><Shell /><SettingsChangedCard /></>);
    expect(await screen.findByText("Trener zmienił ustawienia")).toBeOnTheScreen();
    expect(mockSync.engine.requestSync).toHaveBeenCalled(); // the settings come with the sync
    expect(screen.getByText("Zapas powtórzeń: włączony")).toBeOnTheScreen();
    expect(screen.queryByText("Zapisywanie wagi: włączone")).toBeNull();
    await fireEvent.press(screen.getByTestId("coach-settings-all"));
    expect(screen.getByText("Zapisywanie wagi: włączone")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("coach-accept-settings"));
    expect(screen.queryByText("Trener zmienił ustawienia")).toBeNull();
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(mockApi.post).toHaveBeenCalledWith("/api/coach/notices/seen", { ids: ["s1"] });
  });

  it("an accepted change stays away when saying so failed, and is said again after the next sync", async () => {
    me.notices = [notice("n1")];
    await renderThemed(<Shell />);
    mockApi.post.mockRejectedValueOnce(new Error("offline"));
    await fireEvent.press(await screen.findByTestId("coach-accept-change"));
    mockSync.state = { status: "idle", lastSuccessAt: "t2" };
    await act(async () => synced());
    expect(mockApi.post).toHaveBeenCalledTimes(2);
    expect(mockApi.post).toHaveBeenLastCalledWith("/api/coach/notices/seen", { ids: ["n1"] });
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it("asks nothing before the first sync; during a workout it only learns who is a coach", async () => {
    me.notices = [notice("n1")];
    me.isCoach = true;
    mockSync.state = { status: "idle", lastSuccessAt: null };
    const first = await renderThemed(<Shell />);
    await act(async () => undefined);
    expect(mockApi.get).not.toHaveBeenCalled();
    await first.unmount();
    mockSync.state = { status: "idle", lastSuccessAt: "t1" };
    const shell = await renderThemed(<Shell isTraining />);
    await renderThemed(<BecomeCoachRow />);
    expect(await screen.findByText("Podopieczni")).toBeOnTheScreen();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(mockSync.engine.requestSync).not.toHaveBeenCalled(); // the plan waits too
    await shell.unmount();
    await renderThemed(<Shell />);
    expect(await screen.findByText(TITLE)).toBeOnTheScreen();
  });

  it("a coach is known at the next start, before the server answers (#504)", async () => {
    setIsCoach(true);
    mockApi.get.mockImplementation(() => new Promise(() => undefined));
    await renderThemed(<BecomeCoachRow />);
    expect(screen.getByText("Podopieczni")).toBeOnTheScreen();
  });

  it("logging out forgets the coach's row and the card", async () => {
    me.isCoach = true;
    me.notices = [notice("n1")];
    await renderThemed(<BecomeCoachRow />);
    expect(screen.getByText("Zostań trenerem")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("settings-clients"));
    expect(mockRouter.push).toHaveBeenCalledWith("/clients");
    const shell = await renderThemed(<Shell />);
    await screen.findByText(TITLE);
    await renderThemed(<BecomeCoachRow />);
    expect(await screen.findByText("Podopieczni")).toBeOnTheScreen();
    await shell.unmount();
    await renderThemed(<PlanChangedCard />);
    expect(screen.queryByText(TITLE)).toBeNull();
    await renderThemed(<BecomeCoachRow />);
    expect(screen.getByText("Zostań trenerem")).toBeOnTheScreen();
  });
});
