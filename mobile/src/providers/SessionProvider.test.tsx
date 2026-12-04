import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, Pressable, Text } from "react-native";
import { openNodeDb } from "@/db/testing";
import { createSession, type KeyValueStore } from "@/session";
import { DbProvider, useDbOptional } from "./DbProvider";
import { SessionProvider, useSession } from "./SessionProvider";

jest.mock("@/db/open", () => ({ closeAppDb: jest.fn(), deleteAppDb: jest.fn(), openAppDb: jest.fn(), onDbChange: () => () => undefined }));
jest.mock("@/session/secureStore", () => ({ secureStore: {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "id" }));
jest.mock("./SyncProvider", () => ({ useSyncRequest: () => () => undefined }));

function Probe() {
  const { ready, restoreFailed, retryRestore, state } = useSession();
  const db = useDbOptional();
  return (
    <Pressable testID="retry" onPress={retryRestore}>
      <Text testID="probe">{`${ready ? "ready" : "loading"}|${restoreFailed ? "failed" : "ok"}|${state.status}|${db?.userId ?? "no-db"}`}</Text>
    </Pressable>
  );
}

/** A stored, signed-in session (no profile row in the database) on a keychain that can be locked. */
function world() {
  const data = new Map([["gymgate.userId", "u1"], ["gymgate.refreshToken", "ref"], ["gymgate.deviceId", "dev"]]);
  const lock = { on: true };
  const guard = () => {
    if (lock.on) throw new Error("User interaction is not allowed");
  };
  const store: KeyValueStore = {
    get: async (k) => (guard(), data.get(k) ?? null),
    set: async (k, v) => (guard(), void data.set(k, v)),
    remove: async (k) => (guard(), void data.delete(k)),
  };
  const db = openNodeDb();
  const session = createSession({ baseUrl: "http://x.test", store, openDb: () => db, deleteDb: () => undefined, newId: () => "n" });
  return { session, lock };
}

const view = () => screen.getByTestId("probe").props.children as string;
const flush = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

describe("SessionProvider restore", () => {
  let warn: jest.SpyInstance;
  beforeEach(() => (warn = jest.spyOn(console, "warn").mockImplementation(() => undefined)));
  afterEach(() => warn.mockRestore());

  it("a failed read of the stored session is a retry state, not signed out; the retry button restores it", async () => {
    const { session, lock } = world();
    await render(<SessionProvider session={session}><DbProvider><Probe /></DbProvider></SessionProvider>);
    await flush();
    expect(view()).toBe("loading|failed|signedOut|no-db");
    lock.on = false;
    await fireEvent.press(screen.getByTestId("retry"));
    await flush();
    // No profile row yet: the database is still provided, under the stored account id.
    expect(view()).toBe("ready|ok|active|u1");
  });

  it("retries when the app comes to the foreground", async () => {
    const { session, lock } = world();
    let onChange: (s: string) => void = () => undefined;
    const spy = jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, fn: (s: string) => void) => {
      onChange = fn;
      return { remove: () => undefined };
    }) as never);
    await render(<SessionProvider session={session}><DbProvider><Probe /></DbProvider></SessionProvider>);
    await flush();
    expect(view()).toContain("failed");
    lock.on = false;
    await act(async () => onChange("active"));
    await flush();
    expect(view()).toBe("ready|ok|active|u1");
    spy.mockRestore();
  });
});
