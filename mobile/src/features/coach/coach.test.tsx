import { useState } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { Modal } from "@/ui";
import { renderThemed } from "@/ui/testUtils";
import { subscribeToast } from "@/ui/toast";
import { HttpError } from "@/api/errors";
import { BecomeCoachRow } from "./BecomeCoachRow";
import { CoachRow } from "./CoachRow";
import { PlanChangedDialog } from "./PlanChangedDialog";

const mockApi = { get: jest.fn(), post: jest.fn(), delete: jest.fn() };
const mockSync = { engine: { requestSync: jest.fn() }, state: { status: "idle", lastSuccessAt: "t1" as string | null }, offline: false };
const mockSessionValue = { session: { api: mockApi }, state: { status: "active" } };
jest.mock("@/providers", () => ({ useSession: () => mockSessionValue, useSync: () => mockSync }));
const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
let mockScreen = "client";
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useSegments: () => ["(app)", mockScreen] }));

const CONSENT = "Mateusz Kowal będzie Twoim trenerem. Zobaczy Twoje plany i treningi i może zmieniać plany.";
const notice = (id: string, version = 3) => ({
  id, coachName: "Mateusz Kowal", planKey: "k", planName: "FBW", kind: "UPDATED", version, activePlanName: null, createdAt: "2026-12-22T10:00:00.000Z",
  changes: { days: [{ name: "Trening A", kind: "changed", renamedFrom: null, added: ["Wiosłowanie"], removed: [], reordered: false, alternativesChanged: false, supersetsChanged: false, optional: null }], daysReordered: false, startsVersion: true },
});
let me: { coach: { linkId: string; name: string } | null; isCoach: boolean; notices: unknown[] };

beforeEach(() => {
  jest.clearAllMocks();
  mockScreen = "client";
  me = { coach: null, isCoach: false, notices: [] };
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
    await waitFor(() => expect(mockApi.post).toHaveBeenLastCalledWith("/api/coach/invites/accept", { code: "abcd2345" }));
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

describe("PlanChangedDialog", () => {
  it("after a sync one dialog lists every unread change and OK marks them read", async () => {
    me.notices = [notice("n2", 4), notice("n1")];
    await renderThemed(<PlanChangedDialog isTraining={false} />);
    expect(await screen.findByText("Trener zmienił Twój plan")).toBeOnTheScreen();
    expect(screen.getByText("FBW: wersja 4")).toBeOnTheScreen();
    expect(screen.getByText("FBW: wersja 3")).toBeOnTheScreen();
    expect(screen.getAllByText("+ Wiosłowanie")).toHaveLength(2);
    expect(mockSync.engine.requestSync).toHaveBeenCalled(); // the plans come with the same news
    await fireEvent.press(screen.getByTestId("coach-ok"));
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull();
    expect(mockApi.post).toHaveBeenCalledWith("/api/coach/notices/seen", { ids: ["n2", "n1"] });
  });

  it("never opens over another window, such as the summary of the finished workout: iOS would drop it", async () => {
    me.notices = [notice("n1")];
    let set!: (s: { training: boolean; summary: boolean }) => void;
    const Host = () => {
      const [s, setS] = useState({ training: true, summary: false });
      set = setS;
      return (
        <>
          <Modal isOpen={s.summary} onClose={() => undefined}><Text>Trening zakończony</Text></Modal>
          <PlanChangedDialog isTraining={s.training} />
        </>
      );
    };
    await renderThemed(<Host />);
    await act(async () => set({ training: false, summary: true }));
    await act(async () => undefined);
    expect(screen.getByText("Trening zakończony")).toBeOnTheScreen();
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull();
    await act(async () => set({ training: false, summary: false }));
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull(); // the summary still fades out
    expect(await screen.findByText("Trener zmienił Twój plan")).toBeOnTheScreen();
  });

  it.each(["workout-new", "exercise-picker"])("waits while %s is open", async (name) => {
    mockScreen = name;
    me.notices = [notice("n1")];
    await renderThemed(<PlanChangedDialog isTraining={false} />);
    await act(async () => undefined);
    expect(mockApi.get).toHaveBeenCalled();
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull();
  });

  it("a tap outside only hides the change; a failed „read” is said again after the next sync", async () => {
    me.notices = [notice("n1")];
    const first = await renderThemed(<PlanChangedDialog isTraining={false} />);
    await screen.findByText("Trener zmienił Twój plan");
    await fireEvent.press(screen.getByTestId("modal-backdrop"));
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull();
    expect(mockApi.post).not.toHaveBeenCalled();
    await first.unmount();
    let synced!: () => void;
    const Host = () => {
      const [, setTick] = useState(0);
      synced = () => setTick((n) => n + 1);
      return <PlanChangedDialog isTraining={false} />;
    };
    await renderThemed(<Host />);
    mockApi.post.mockRejectedValueOnce(new Error("offline"));
    await fireEvent.press(await screen.findByTestId("coach-ok"));
    mockSync.state = { status: "idle", lastSuccessAt: "t2" };
    await act(async () => synced());
    expect(mockApi.post).toHaveBeenCalledTimes(2);
    expect(mockApi.post).toHaveBeenLastCalledWith("/api/coach/notices/seen", { ids: ["n1"] });
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull();
  });

  it("„Zobacz plan” opens Plany", async () => {
    me.notices = [notice("n1")];
    await renderThemed(<PlanChangedDialog isTraining={false} />);
    await fireEvent.press(await screen.findByTestId("coach-open-plan"));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/plans");
    expect(mockApi.post).toHaveBeenCalledWith("/api/coach/notices/seen", { ids: ["n1"] });
  });

  it("asks nothing before the first sync; during a workout it only learns who is a coach", async () => {
    me.notices = [notice("n1")];
    me.isCoach = true;
    mockSync.state = { status: "idle", lastSuccessAt: null };
    const first = await renderThemed(<PlanChangedDialog isTraining={false} />);
    await act(async () => undefined);
    expect(mockApi.get).not.toHaveBeenCalled();
    await first.unmount();
    mockSync.state = { status: "idle", lastSuccessAt: "t1" };
    const shell = await renderThemed(<PlanChangedDialog isTraining />);
    await renderThemed(<BecomeCoachRow />);
    expect(await screen.findByText("Podopieczni")).toBeOnTheScreen();
    expect(screen.queryByText("Trener zmienił Twój plan")).toBeNull();
    expect(mockSync.engine.requestSync).not.toHaveBeenCalled(); // the plan waits too
    await shell.unmount();
    await renderThemed(<PlanChangedDialog isTraining={false} />);
    expect(await screen.findByText("Trener zmienił Twój plan")).toBeOnTheScreen();
  });

  it("the server's answer turns the settings row into „Podopieczni”; logging out forgets it", async () => {
    me.isCoach = true;
    await renderThemed(<BecomeCoachRow />);
    expect(screen.getByText("Zostań trenerem")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("settings-clients"));
    expect(mockRouter.push).toHaveBeenCalledWith("/clients");
    const shell = await renderThemed(<PlanChangedDialog isTraining={false} />);
    await renderThemed(<BecomeCoachRow />);
    expect(await screen.findByText("Podopieczni")).toBeOnTheScreen();
    await shell.unmount();
    expect(screen.getByText("Zostań trenerem")).toBeOnTheScreen();
  });
});
