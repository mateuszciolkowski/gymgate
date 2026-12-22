// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { API_BASE } from "@/config/api";
import { keepPushDeviceFor, pushState, turnPushOff, turnPushOn } from "./push";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));

const KEY = "BBZuqtCG2mjysIDcyA0avCVLj04SFw7BldUCzPTkvfk5BPV8SzFO6Do5CgZ1kF6WjLd9mxJ7fkqZ1ZcLP2hQe3c";
const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let subscription: { endpoint: string; options: { applicationServerKey: ArrayBuffer }; unsubscribe: () => Promise<boolean> } | null;
let subscribe: ReturnType<typeof vi.fn>;
let permission: NotificationPermission;
const ask = vi.fn(async () => (permission = permission === "default" ? "granted" : permission));
const subscribed = (key = KEY) => ({
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  options: { applicationServerKey: bytes(key).buffer as ArrayBuffer },
  unsubscribe: vi.fn(async () => { subscription = null; return true; }),
});
const browser = (ua: string, standalone = false) => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  vi.stubGlobal("matchMedia", () => ({ matches: standalone }));
};

beforeEach(() => {
  localStorage.clear();
  subscription = null;
  permission = "default";
  subscribe = vi.fn(async () => (subscription = subscribed()));
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistration: async () => ({ pushManager: { getSubscription: async () => subscription, subscribe } }) } });
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { get permission() { return permission; }, requestPermission: ask });
  browser("Mozilla/5.0 (Linux; Android 16) Chrome/140");
  api.mockResolvedValue(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  delete (navigator as { serviceWorker?: unknown }).serviceWorker;
});

describe("phone notifications in the browser (ADR 075)", () => {
  it("turning on asks for permission, subscribes and gives the address to the account", async () => {
    expect(await pushState("ola", KEY)).toBe("off");
    const turning = turnPushOn("ola", KEY);
    expect(ask).toHaveBeenCalledTimes(1); // still inside the tap: after any await Safari refuses the question
    await turning;
    expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: expect.any(Uint8Array) });
    expect(api).toHaveBeenCalledWith(`${API_BASE}/api/push/devices`, "POST", { address: subscription!.endpoint });
    expect(await pushState("ola", KEY)).toBe("on");
  });

  it("a refused subscription is explained in Polish, not in the browser's words", async () => {
    subscribe.mockRejectedValueOnce(new DOMException("Registration failed - push service error", "AbortError"));
    await expect(turnPushOn("ola", KEY)).rejects.toThrow("Nie udało się włączyć powiadomień");
  });

  it("no permission: nothing is subscribed, and the state says it is blocked", async () => {
    permission = "denied";
    await turnPushOn("ola", KEY);
    expect(subscribe).not.toHaveBeenCalled();
    expect(await pushState("ola", KEY)).toBe("blocked");
  });

  it("an address the server did not take is given up, so „on” is never a lie", async () => {
    api.mockRejectedValue(new Error("offline"));
    await expect(turnPushOn("ola", KEY)).rejects.toThrow("offline");
    expect(subscription).toBeNull();
    expect(await pushState("ola", KEY)).toBe("off");
  });

  it("a subscription made for an older server key counts as off and is replaced", async () => {
    localStorage.setItem("gymgate_push_owner", "ola");
    const old = subscribed("BAAA" + KEY.slice(4));
    subscription = old;
    permission = "granted";
    expect(await pushState("ola", KEY)).toBe("off");
    await turnPushOn("ola", KEY);
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(await pushState("ola", KEY)).toBe("on");
  });

  it("turning off removes the address here and on the server", async () => {
    await turnPushOn("ola", KEY);
    const { endpoint, unsubscribe } = subscription!;
    await turnPushOff();
    expect(unsubscribe).toHaveBeenCalled();
    expect(api).toHaveBeenLastCalledWith(`${API_BASE}/api/push/devices/remove`, "POST", { address: endpoint });
    expect(await pushState("ola", KEY)).toBe("off");
  });

  it("offline, turning off still silences this device", async () => {
    await turnPushOn("ola", KEY);
    api.mockRejectedValue(new Error("offline"));
    await turnPushOff();
    expect(subscription).toBeNull();
  });

  it("a shared phone: another person's sign-in ends the previous one's notifications, the same person keeps them", async () => {
    await turnPushOn("ola", KEY);
    api.mockClear();
    await keepPushDeviceFor("ola");
    expect(subscription).not.toBeNull();
    // The server may have lost the address, or the browser may have changed it.
    expect(api).toHaveBeenCalledWith(`${API_BASE}/api/push/devices`, "POST", { address: subscription!.endpoint });
    await keepPushDeviceFor("jan");
    expect(subscription).toBeNull();
  });

  it("an iPhone needs the app on the home screen first; other browsers without push show nothing", async () => {
    vi.stubGlobal("PushManager", undefined);
    delete (window as { PushManager?: unknown }).PushManager;
    browser("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari");
    expect(await pushState("ola", KEY)).toBe("install");
    browser("Mozilla/5.0 (X11; Linux) Something");
    expect(await pushState("ola", KEY)).toBe("unsupported");
  });

  it("a server without a key offers nothing", async () => {
    expect(await pushState("ola", null)).toBe("unsupported");
  });
});

describe("push-sw.js", () => {
  const listeners: Record<string, (e: unknown) => void> = {};
  const show = vi.fn(async () => undefined);
  const app = (url = "https://gymgate.app/") => ({ url, focus: vi.fn(async () => undefined), postMessage: vi.fn() });
  let windows: ReturnType<typeof app>[];
  const openWindow = vi.fn(async () => undefined);
  const run = async (type: string, event: object) => {
    let work: Promise<unknown> = Promise.resolve();
    listeners[type]!({ ...event, waitUntil: (p: Promise<unknown>) => (work = p) });
    await work;
  };
  beforeEach(() => {
    windows = [];
    const self = { addEventListener: (t: string, l: (e: unknown) => void) => (listeners[t] = l), registration: { showNotification: show }, clients: { matchAll: async () => windows, openWindow } };
    new Function("self", readFileSync("public/push-sw.js", "utf8"))(self);
  });

  it("an empty signal shows the fixed text, one at a time", async () => {
    await run("push", { data: null });
    expect(show).toHaveBeenCalledWith("Trener zmienił Twój plan", expect.objectContaining({ tag: "coach-plan", renotify: true, body: "Otwórz GymGate i zobacz, co się zmieniło." }));
  });

  it("a tap goes to the open app, or opens it", async () => {
    const close = vi.fn();
    await run("notificationclick", { notification: { close } });
    expect(close).toHaveBeenCalled();
    expect(openWindow).toHaveBeenCalledWith("/");
    windows = [app("https://gymgate.app/regulamin.html"), app()];
    await run("notificationclick", { notification: { close } });
    expect(windows[0]!.focus).not.toHaveBeenCalled();
    expect(windows[1]!.focus).toHaveBeenCalled();
    expect(openWindow).toHaveBeenCalledTimes(1);
  });

  it("an app that is already on the screen is told to show the change", async () => {
    windows = [app()];
    await run("push", { data: null });
    expect(windows[0]!.postMessage).toHaveBeenCalledWith("coach-plan");
    await run("notificationclick", { notification: { close: vi.fn() } });
    expect(windows[0]!.postMessage).toHaveBeenCalledTimes(2);
  });
});
