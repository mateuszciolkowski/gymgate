// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { showToast } from "@/utils/toast";
import { CoachRow } from "./CoachRow";
import { CoachInviteLink } from "./CoachInviteDialog";
import { PlanChangedCard } from "./PlanChangedCard";
import { SettingsChangedCard } from "./SettingsChangedCard";
import { useCoachNotices } from "./useCoachNotices";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "ola" } }) }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));

const CONSENT = "Mateusz Kowal będzie Twoim trenerem. Zobaczy Twoje plany, treningi, ustawienia treningu, wagę i siłownie. Treningów nie może zmieniać, resztę tak. Dostęp do wagi i siłowni wyłączysz w Ustawieniach.";
const notice = (id: string, over = {}) => ({
  id, coachName: "Mateusz Kowal", planKey: "k", planName: "FBW", kind: "UPDATED", version: 3, activePlanName: null, createdAt: "2026-12-22T10:00:00.000Z",
  changes: { days: [{ name: "Trening A", kind: "changed", renamedFrom: null, added: ["Wiosłowanie"], removed: ["Wyciskanie"], reordered: false, alternativesChanged: false, supersetsChanged: false, optional: null }], daysReordered: false, startsVersion: true },
  ...over,
});
let me: { coach: { linkId: string; name: string; weightAndGym?: boolean } | null; isCoach: boolean; notices: unknown[]; settingsNotices?: unknown[] };
let calls: string[];

beforeEach(() => {
  me = { coach: null, isCoach: false, notices: [] };
  calls = [];
  api.mockImplementation(async (url: string, method: string, body?: unknown) => {
    const path = url.slice(url.indexOf("/api/coach") + 10);
    calls.push([method, path, ...(body ? [JSON.stringify(body)] : [])].join(" "));
    if (path === "/me") return structuredClone(me);
    if (path.startsWith("/invites/")) {
      if (path.endsWith("accept")) me.coach = { linkId: "l1", name: "Mateusz Kowal" };
      return { coachName: "Mateusz Kowal" };
    }
    if (method === "DELETE") me.coach = null;
    return null;
  });
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CoachRow", () => {
  it("a code leads to the consent question; only „Zgadzam się” shares anything", async () => {
    render(<CoachRow isOnline />);
    fireEvent.click(await screen.findByText("Mam kod od trenera"));
    fireEvent.change(screen.getByLabelText("Kod od trenera"), { target: { value: "abcd2345" } });
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect((await screen.findByRole("dialog")).textContent).toBeTruthy();
    await screen.findByText(CONSENT);
    expect(calls).toContain('POST /invites/preview {"code":"abcd2345"}');
    expect(calls.some((c) => c.includes("accept"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Zgadzam się" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(calls).toContain('POST /invites/accept {"code":"abcd2345","weightAndGym":true}');
    expect(await screen.findByText("Mateusz Kowal")).toBeTruthy();
  });


  it("a tap before the coach is known waits for the answer; a failure says why", async () => {
    let answer!: () => void;
    api.mockImplementationOnce(() => new Promise(() => undefined)); // the first request hangs
    api.mockImplementationOnce(() => new Promise((r) => (answer = () => r(structuredClone(me)))));
    render(<CoachRow isOnline />);
    expect(screen.queryByText("Mam kod od trenera")).toBeNull();
    fireEvent.click(screen.getByText("Trener"));
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(async () => answer());
    expect(screen.getByLabelText("Kod od trenera")).toBeTruthy();
    cleanup();
    api.mockRejectedValueOnce(new Error("500")).mockRejectedValueOnce(new Error("Serwer nie odpowiada"));
    render(<CoachRow isOnline />);
    await act(async () => undefined);
    fireEvent.click(screen.getByText("Trener"));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Serwer nie odpowiada"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("„Nie teraz” shares nothing", async () => {
    render(<CoachRow isOnline />);
    fireEvent.click(await screen.findByText("Mam kod od trenera"));
    fireEvent.change(screen.getByLabelText("Kod od trenera"), { target: { value: "ABCD2345" } });
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    await screen.findByText(CONSENT);
    fireEvent.click(screen.getByRole("button", { name: "Nie teraz" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.some((c) => c.includes("accept"))).toBe(false);
  });

  it("a wrong code shows the server's text and keeps the dialog open", async () => {
    render(<CoachRow isOnline />);
    fireEvent.click(await screen.findByText("Mam kod od trenera"));
    api.mockRejectedValueOnce(new Error("Kod jest nieprawidłowy albo wygasł"));
    fireEvent.change(screen.getByLabelText("Kod od trenera"), { target: { value: "ZZZZ" } });
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Kod jest nieprawidłowy albo wygasł");
    expect(screen.getByLabelText("Kod od trenera")).toBeTruthy();
  });

  it("„Zakończ współpracę” asks first", async () => {
    me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    render(<CoachRow isOnline />);
    fireEvent.click(await screen.findByText("Mateusz Kowal"));
    expect(calls).toEqual(["GET /me"]);
    fireEvent.click(screen.getByRole("button", { name: "Zakończ współpracę" }));
    await waitFor(() => expect(calls).toContain("DELETE /links/l1"));
    expect(await screen.findByText("Mam kod od trenera")).toBeTruthy();
  });

  it("offline asks nothing of the server and says why", () => {
    render(<CoachRow isOnline={false} />);
    fireEvent.click(screen.getByText("Trener"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(showToast).toHaveBeenCalledWith("Trener wymaga połączenia z internetem.");
    expect(calls).toEqual([]);
  });
});

describe("CoachInviteLink", () => {
  it("a link opens the consent question straight away and leaves no code in the address", async () => {
    window.history.replaceState(null, "", "/#trener=ABCD2345");
    render(<CoachInviteLink />);
    await screen.findByText(CONSENT);
    expect(window.location.hash).toBe("");
  });

  it("the code outlives an expired session: the question comes back after the next login", async () => {
    window.history.replaceState(null, "", "/#trener=ABCD2345");
    const { unmount } = render(<CoachInviteLink />);
    await screen.findByText(CONSENT);
    unmount(); // the session was refused: the login screen
    render(<CoachInviteLink />);
    await screen.findByText(CONSENT);
    fireEvent.click(screen.getByRole("button", { name: "Nie teraz" }));
    cleanup();
    render(<CoachInviteLink />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a link opened in the running app asks too", async () => {
    render(<CoachInviteLink />);
    window.history.replaceState(null, "", "/#trener=ABCD2345");
    act(() => void window.dispatchEvent(new HashChangeEvent("hashchange")));
    await screen.findByText(CONSENT);
    expect(window.location.hash).toBe("");
  });

  it("the trainee switches the consent to weight and gym; a refused change goes back (ADR 175)", async () => {
    me.coach = { linkId: "l1", name: "Mateusz Kowal", weightAndGym: true };
    render(<CoachRow isOnline />);
    const row = await screen.findByRole("switch", { name: "Trener widzi wagę i siłownię" });
    fireEvent.click(row);
    expect(row.getAttribute("aria-checked")).toBe("false");
    await waitFor(() => expect(calls).toContain('PATCH /links/l1 {"weightAndGym":false}'));
    api.mockRejectedValueOnce(new Error("500"));
    fireEvent.click(row);
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("500"));
    expect(row.getAttribute("aria-checked")).toBe("false");
  });

  it("the code cannot change while the coach is being looked up", async () => {
    render(<CoachRow isOnline />);
    fireEvent.click(await screen.findByText("Mam kod od trenera"));
    fireEvent.change(screen.getByLabelText("Kod od trenera"), { target: { value: "abcd2345" } });
    api.mockImplementationOnce(() => new Promise(() => undefined));
    fireEvent.click(screen.getByRole("button", { name: "Dalej" }));
    expect((screen.getByLabelText("Kod od trenera") as HTMLInputElement).disabled).toBe(true);
  });

  it("shows nothing without a code", () => {
    render(<CoachInviteLink />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe("„Twój plan się zmienił” on Start (ADR 079)", () => {
  const TITLE = "Twój plan się zmienił";
  const props = () => ({ isOnline: true, isTraining: false, refresh: vi.fn(async () => void calls.push("refresh")) as () => Promise<unknown> });
  const Start = (p: ReturnType<typeof props>) => <PlanChangedCard {...useCoachNotices(p)} />;
  const comeBack = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  const accept = () => fireEvent.click(screen.getByRole("button", { name: "Akceptuj" }));

  it("a small card, never a window; the changes open on demand and „Akceptuj” marks them all read", async () => {
    me.notices = [notice("n2", { version: 4 }), notice("n1")];
    const { container } = render(<Start {...props()} />);
    await screen.findByText(TITLE);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toEqual(["GET /me", "refresh"]);
    expect(container.textContent).toContain("Mateusz Kowal");
    expect(container.textContent).not.toContain("Wiosłowanie");
    fireEvent.click(screen.getByRole("button", { name: "Zobacz zmiany" }));
    const text = container.textContent!;
    expect(text.indexOf("FBW: wersja 4")).toBeGreaterThan(-1);
    expect(text.indexOf("FBW: wersja 4")).toBeLessThan(text.indexOf("FBW: wersja 3"));
    expect(text).toContain("+ Wiosłowanie");
    expect(text).toContain("− Wyciskanie");
    accept();
    expect(screen.queryByText(TITLE)).toBeNull();
    await waitFor(() => expect(calls).toContain('POST /notices/seen {"ids":["n2","n1"]}'));
  });

  it("changed settings have their own card, and accepting one leaves the other (ADR 174)", async () => {
    me.notices = [notice("n1")];
    me.settingsNotices = [{ id: "s1", coachName: "Mateusz Kowal", changes: [{ key: "reserve", before: null, after: true }], createdAt: "" }];
    const shared = props();
    const Both = () => {
      const news = useCoachNotices(shared);
      return (
        <>
          <PlanChangedCard notices={news.notices} onAccept={news.onAccept} />
          <SettingsChangedCard notices={news.settingsNotices} onAccept={news.onAcceptSettings} />
        </>
      );
    };
    render(<Both />);
    const card = await screen.findByTestId("coach-settings-change");
    expect(card.textContent).toContain("Zapas powtórzeń: włączony");
    expect(calls).toContain("refresh"); // this device takes the settings over
    fireEvent.click(within(card).getByRole("button", { name: "Akceptuj" }));
    expect(screen.queryByTestId("coach-settings-change")).toBeNull();
    expect(screen.getByText(TITLE)).toBeTruthy();
    await waitFor(() => expect(calls).toContain('POST /notices/seen {"ids":["s1"]}'));
  });

  it("waits until the workout is over", async () => {
    me.notices = [notice("n1")];
    const p = props();
    const { rerender } = render(<Start {...p} isTraining />);
    await act(async () => undefined);
    expect(calls).toEqual([]);
    rerender(<Start {...p} isTraining={false} />);
    await screen.findByText(TITLE);
    rerender(<Start {...p} isTraining />);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it("asks nothing offline, and again when the app comes back to the front", async () => {
    const p = props();
    const { rerender } = render(<Start {...p} isOnline={false} />);
    await act(async () => undefined);
    expect(calls).toEqual([]);
    rerender(<Start {...p} isOnline />);
    await waitFor(() => expect(calls).toEqual(["GET /me"]));
    me.notices = [notice("n1")];
    await comeBack();
    expect(await screen.findByText(TITLE)).toBeTruthy();
  });

  it("a change accepted while the plans refresh again stays away; one accepted on another device goes away", async () => {
    me.notices = [notice("n1")];
    let refreshed!: () => void;
    const refresh = vi.fn(async () => undefined as unknown);
    render(<Start {...props()} refresh={refresh} />);
    await screen.findByText(TITLE);
    refresh.mockImplementationOnce(() => new Promise((r) => (refreshed = () => r(undefined))));
    await comeBack();
    accept();
    await act(async () => refreshed());
    expect(screen.queryByText(TITLE)).toBeNull();
    me.notices = [notice("n2")];
    await comeBack();
    await screen.findByText(TITLE);
    me.notices = [];
    await comeBack();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it("back in front, a trainee's plans refresh even when the change was accepted on another device", async () => {
    render(<Start {...props()} />);
    await waitFor(() => expect(calls).toEqual(["GET /me"]));
    await comeBack();
    expect(calls).not.toContain("refresh"); // nobody's trainee
    me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    await comeBack();
    expect(calls).toContain("refresh");
  });

  it("an accepted change does not come back when saying so failed; it is said again", async () => {
    me.notices = [notice("n1")];
    render(<Start {...props()} />);
    await screen.findByText(TITLE);
    api.mockRejectedValueOnce(new Error("500"));
    accept();
    await act(async () => undefined);
    expect(calls.some((c) => c.includes("seen"))).toBe(false);
    await comeBack();
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(calls).toContain('POST /notices/seen {"ids":["n1"]}');
  });
});

describe("the menu remembers that this account is a coach (#504)", () => {
  afterEach(() => localStorage.clear());

  it("knows it at once after a restart, and forgets it at logout", async () => {
    me.isCoach = true;
    const first = await import("./coachApi");
    await first.coachApi.me();
    vi.resetModules();
    const restarted = await import("./coachApi");
    const { renderHook } = await import("@testing-library/react");
    expect(renderHook(() => restarted.useIsCoach()).result.current).toBe(true);
    localStorage.removeItem("gymgate_is_coach"); // logout (AuthContext)
    vi.resetModules();
    const nextAccount = await import("./coachApi");
    expect(renderHook(() => nextAccount.useIsCoach()).result.current).toBe(false);
  });
});
