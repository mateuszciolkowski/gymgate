// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { showToast } from "@/utils/toast";
import { CoachRow } from "./CoachRow";
import { CoachInviteLink } from "./CoachInviteDialog";
import { PlanChangedDialog } from "./PlanChangedDialog";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "ola" } }) }));
vi.mock("./PushRow", () => ({ PushRow: ({ hasCoach }: { hasCoach: boolean }) => <p>{hasCoach ? "Powiadomienia" : "Bez trenera"}</p> }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));

const CONSENT = "Mateusz Kowal będzie Twoim trenerem. Zobaczy Twoje plany i treningi i może zmieniać plany.";
const notice = (id: string, over = {}) => ({
  id, coachName: "Mateusz Kowal", planKey: "k", planName: "FBW", kind: "UPDATED", version: 3, activePlanName: null, createdAt: "2026-12-22T10:00:00.000Z",
  changes: { days: [{ name: "Trening A", kind: "changed", renamedFrom: null, added: ["Wiosłowanie"], removed: ["Wyciskanie"], reordered: false, alternativesChanged: false, supersetsChanged: false, optional: null }], daysReordered: false, startsVersion: true },
  ...over,
});
let me: { coach: { linkId: string; name: string } | null; isCoach: boolean; notices: unknown[] };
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
    expect(calls).toContain('POST /invites/accept {"code":"abcd2345"}');
    expect(await screen.findByText("Mateusz Kowal")).toBeTruthy();
  });

  it("notifications are offered only to somebody with a coach, online", async () => {
    render(<CoachRow isOnline />);
    await screen.findByText("Mam kod od trenera");
    expect(screen.queryByText("Powiadomienia")).toBeNull();
    cleanup();
    me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    const { rerender } = render(<CoachRow isOnline />);
    expect(await screen.findByText("Powiadomienia")).toBeTruthy();
    rerender(<CoachRow isOnline={false} />);
    expect(screen.queryByText("Powiadomienia")).toBeNull();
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

describe("PlanChangedDialog", () => {
  const props = () => ({ isOnline: true, isTraining: false, refresh: vi.fn(async () => void calls.push("refresh")), onOpenPlans: vi.fn() });

  it("one dialog lists every unread change in the server's order, after the plans are refreshed", async () => {
    me.notices = [notice("n2", { version: 4 }), notice("n1")];
    const p = props();
    render(<PlanChangedDialog {...p} />);
    const dialog = await screen.findByRole("dialog");
    expect(screen.getByText("Trener zmienił Twój plan")).toBeTruthy();
    const text = dialog.textContent!;
    expect(text.indexOf("FBW: wersja 4")).toBeGreaterThan(-1);
    expect(text.indexOf("FBW: wersja 4")).toBeLessThan(text.indexOf("FBW: wersja 3"));
    expect(text).toContain("+ Wiosłowanie");
    expect(text).toContain("− Wyciskanie");
    expect(calls).toEqual(["GET /me", "refresh"]);
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(calls).toContain('POST /notices/seen {"ids":["n2","n1"]}'));
    expect(p.onOpenPlans).not.toHaveBeenCalled();
  });

  it("„Zobacz plan” opens Plany and marks the change read", async () => {
    me.notices = [notice("n1")];
    const p = props();
    render(<PlanChangedDialog {...p} />);
    fireEvent.click(await screen.findByRole("button", { name: "Zobacz plan" }));
    expect(p.onOpenPlans).toHaveBeenCalledOnce();
    await waitFor(() => expect(calls).toContain('POST /notices/seen {"ids":["n1"]}'));
  });

  it("waits until the workout is over", async () => {
    me.notices = [notice("n1")];
    const p = props();
    const { rerender } = render(<PlanChangedDialog {...p} isTraining />);
    await act(async () => undefined);
    expect(calls).toEqual([]);
    rerender(<PlanChangedDialog {...p} isTraining={false} />);
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("asks nothing offline, and again when the app comes back to the front", async () => {
    const p = props();
    const { rerender } = render(<PlanChangedDialog {...p} isOnline={false} />);
    await act(async () => undefined);
    expect(calls).toEqual([]);
    rerender(<PlanChangedDialog {...p} isOnline />);
    await waitFor(() => expect(calls).toEqual(["GET /me"]));
    me.notices = [notice("n1")];
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("asks at once when the service worker says a notification came or was tapped (ADR 075)", async () => {
    const worker = new EventTarget();
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: worker });
    render(<PlanChangedDialog {...props()} />);
    await waitFor(() => expect(calls).toEqual(["GET /me"]));
    me.notices = [notice("n1")];
    act(() => void worker.dispatchEvent(new MessageEvent("message", { data: "something else" })));
    expect(calls).toEqual(["GET /me"]);
    act(() => void worker.dispatchEvent(new MessageEvent("message", { data: "coach-plan" })));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  });

  it("a change closed while the plans refresh again stays closed; one closed on another device goes away", async () => {
    me.notices = [notice("n1")];
    let refreshed!: () => void;
    const refresh = vi.fn(async () => undefined as unknown);
    render(<PlanChangedDialog isOnline isTraining={false} refresh={refresh} onOpenPlans={vi.fn()} />);
    await screen.findByRole("dialog");
    refresh.mockImplementationOnce(() => new Promise((r) => (refreshed = () => r(undefined))));
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await act(async () => refreshed());
    expect(screen.queryByRole("dialog")).toBeNull();
    me.notices = [notice("n2")];
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await screen.findByRole("dialog");
    me.notices = [];
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a tap outside only hides the change; the next start shows it again", async () => {
    me.notices = [notice("n1")];
    const { unmount } = render(<PlanChangedDialog {...props()} />);
    fireEvent.click((await screen.findByRole("dialog")).parentElement!);
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls.some((c) => c.includes("seen"))).toBe(false);
    unmount();
    render(<PlanChangedDialog {...props()} />);
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("back in front, a trainee's plans refresh even when the change was read on another device", async () => {
    render(<PlanChangedDialog {...props()} />);
    await waitFor(() => expect(calls).toEqual(["GET /me"]));
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(calls).not.toContain("refresh"); // nobody's trainee
    me.coach = { linkId: "l1", name: "Mateusz Kowal" };
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(calls).toContain("refresh");
  });

  it("a change closed here does not come back when marking it read failed", async () => {
    me.notices = [notice("n1")];
    render(<PlanChangedDialog {...props()} />);
    await screen.findByRole("dialog");
    api.mockRejectedValueOnce(new Error("500"));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    await act(async () => undefined);
    expect(calls.some((c) => c.includes("seen"))).toBe(false);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(calls).toContain('POST /notices/seen {"ids":["n1"]}'); // said again
  });
});
