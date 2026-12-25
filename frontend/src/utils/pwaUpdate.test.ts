// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Options = { onNeedRefresh: () => void; onRegisteredSW: (url: string, reg: ServiceWorkerRegistration | undefined) => void };
const { sw } = vi.hoisted(() => ({ sw: { options: null as Options | null, apply: vi.fn(async () => undefined) } }));
vi.mock("virtual:pwa-register", () => ({
  registerSW: (options: Options) => {
    sw.options = options;
    return sw.apply;
  },
}));

const setOnline = (online: boolean) => Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
const setVisible = (visible: boolean) =>
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (visible ? "visible" : "hidden") });

/** A fake registration; `found` decides what update() leaves behind. */
const fakeRegistration = (found?: "waiting" | "installing") => {
  const worker = Object.assign(new EventTarget(), { state: "installing" as ServiceWorkerState });
  const reg = {
    installing: null as unknown,
    waiting: null as unknown,
    update: vi.fn(async () => {
      if (found === "waiting") reg.waiting = {};
      if (found === "installing") reg.installing = worker;
    }),
  };
  const install = () => {
    worker.state = "installed";
    reg.installing = null;
    reg.waiting = worker;
    worker.dispatchEvent(new Event("statechange"));
  };
  return { reg, install };
};

const load = async (reg?: object) => {
  vi.resetModules();
  const mod = await import("./pwaUpdate");
  mod.initPwaUpdates();
  sw.options!.onRegisteredSW("/sw.js", reg as ServiceWorkerRegistration | undefined);
  return mod;
};

beforeEach(() => {
  vi.useFakeTimers();
  setOnline(true);
  setVisible(true);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("background update checks", () => {
  it("checks when the app becomes visible again, not while hidden or offline", async () => {
    const { reg } = fakeRegistration();
    await load(reg);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(reg.update).toHaveBeenCalledTimes(1);
    setVisible(false);
    document.dispatchEvent(new Event("visibilitychange"));
    setVisible(true);
    setOnline(false);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(reg.update).toHaveBeenCalledTimes(1);
  });

  it("checks every 30 minutes while visible", async () => {
    const { reg } = fakeRegistration();
    const { UPDATE_INTERVAL_MS } = await load(reg);
    vi.advanceTimersByTime(UPDATE_INTERVAL_MS);
    expect(reg.update).toHaveBeenCalledTimes(1);
    setVisible(false);
    vi.advanceTimersByTime(UPDATE_INTERVAL_MS);
    expect(reg.update).toHaveBeenCalledTimes(1);
  });
});

describe("checkForPwaUpdate", () => {
  it("is unsupported without a registered worker", async () => {
    const { checkForPwaUpdate } = await load(undefined);
    await expect(checkForPwaUpdate()).resolves.toBe("unsupported");
  });

  it("reports offline without asking the server", async () => {
    const { reg } = fakeRegistration();
    const { checkForPwaUpdate } = await load(reg);
    setOnline(false);
    await expect(checkForPwaUpdate()).resolves.toBe("offline");
    expect(reg.update).not.toHaveBeenCalled();
  });

  it("reports offline when the update request fails", async () => {
    const { reg } = fakeRegistration();
    reg.update.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { checkForPwaUpdate } = await load(reg);
    await expect(checkForPwaUpdate()).resolves.toBe("offline");
  });

  it("reports latest when no new worker shows up", async () => {
    const { reg } = fakeRegistration();
    const { checkForPwaUpdate } = await load(reg);
    await expect(checkForPwaUpdate()).resolves.toBe("latest");
  });

  it("reports update when a worker is already waiting", async () => {
    const { reg } = fakeRegistration("waiting");
    const { checkForPwaUpdate } = await load(reg);
    await expect(checkForPwaUpdate()).resolves.toBe("update");
  });

  it("waits for an installing worker and then reports update", async () => {
    const { reg, install } = fakeRegistration("installing");
    const { checkForPwaUpdate } = await load(reg);
    let result: string | undefined;
    const check = checkForPwaUpdate().then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(0);
    expect(result).toBeUndefined();
    install();
    await check;
    expect(result).toBe("update");
  });

  it("reports update at once after onNeedRefresh and tells subscribers", async () => {
    const { reg } = fakeRegistration();
    const { checkForPwaUpdate, subscribePwaUpdate } = await load(reg);
    const listener = vi.fn();
    subscribePwaUpdate(listener);
    sw.options!.onNeedRefresh();
    expect(listener).toHaveBeenLastCalledWith(true);
    await expect(checkForPwaUpdate()).resolves.toBe("update");
    expect(reg.update).not.toHaveBeenCalled();
  });
});

describe("applyPwaUpdate", () => {
  /** A worker that waits; `activate` is what the browser does after SKIP_WAITING. */
  const waitingWorker = () => {
    const worker = Object.assign(new EventTarget(), { state: "installed" as ServiceWorkerState });
    const activate = () => {
      worker.state = "activated";
      worker.dispatchEvent(new Event("statechange"));
    };
    return { worker, activate };
  };

  it("reloads once the new worker is active, also when no worker controlled the page (first visit, hard reload)", async () => {
    const { worker, activate } = waitingWorker();
    const { applyPwaUpdate } = await load({ waiting: worker, update: vi.fn() });
    const reload = vi.fn();
    const done = applyPwaUpdate(reload);
    await vi.advanceTimersByTimeAsync(0);
    expect(sw.apply).toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    activate();
    await done;
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads at once when nothing is waiting any more (another tab installed it)", async () => {
    const { applyPwaUpdate } = await load({ waiting: null, update: vi.fn() });
    const reload = vi.fn();
    await applyPwaUpdate(reload);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads after a few seconds when the worker never reports back", async () => {
    const { worker } = waitingWorker();
    const { applyPwaUpdate, ACTIVATION_TIMEOUT_MS } = await load({ waiting: worker, update: vi.fn() });
    const reload = vi.fn();
    const done = applyPwaUpdate(reload);
    await vi.advanceTimersByTimeAsync(ACTIVATION_TIMEOUT_MS);
    await done;
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
