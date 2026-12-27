// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { showRetryToast, showToast } from "@/utils/toast";
import { applyPwaUpdate, checkForPwaUpdate } from "@/utils/pwaUpdate";
import { MenuScreen } from "./MenuScreen";

const { auth, data } = vi.hoisted(() => ({
  auth: { user: { firstName: "Jan", lastName: "Kowalski", email: "jan@example.com" }, logout: vi.fn() },
  data: { workouts: [], resetLocalCache: vi.fn() },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/contexts/data", async (load) => ({ ...(await load<typeof import("@/contexts/data")>()), useData: () => data }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
vi.mock("@/utils/pwaUpdate", () => ({
  checkForPwaUpdate: vi.fn(),
  applyPwaUpdate: vi.fn(),
  subscribePwaUpdate: (cb: (ready: boolean) => void) => {
    cb(false);
    return () => undefined;
  },
}));

const onOpenAdmin = vi.fn();
const renderMenu = () =>
  render(<MenuScreen theme="dark" setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={onOpenAdmin} onRunTour={vi.fn()} />);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MenuScreen (#208)", () => {
  it("asks before refreshing local data in the app's dialog, not window.confirm", async () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    data.resetLocalCache.mockResolvedValueOnce(undefined);
    renderMenu();
    fireEvent.click(screen.getByText("Pobierz dane od nowa"));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog").textContent).toContain("Pobierzemy Twoje treningi i plany z serwera");
    fireEvent.click(screen.getByRole("button", { name: "Pobierz" }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Dane są aktualne."));
    expect(data.resetLocalCache).toHaveBeenCalledOnce();
  });

  it("shows „Panel admina” only to an admin (ADR 107)", () => {
    renderMenu();
    expect(screen.queryByText("Panel admina")).toBeNull();
    cleanup();
    Object.assign(auth.user, { isAdmin: true });
    renderMenu();
    fireEvent.click(screen.getByText("Panel admina"));
    expect(onOpenAdmin).toHaveBeenCalledOnce();
    Object.assign(auth.user, { isAdmin: false });
  });

  it("„Samouczek” starts the chosen tutorial (ADR 100)", () => {
    const onRunTour = vi.fn();
    render(<MenuScreen theme="dark" setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={onOpenAdmin} onRunTour={onRunTour} />);
    for (const name of [/Poznaj aplikację/, /^Plany/, /Pierwszy trening/]) fireEvent.click(screen.getByRole("button", { name }));
    expect(onRunTour.mock.calls.flat()).toEqual(["app", "plans", "workout"]);
  });

  it("cancelling the dialog refreshes nothing", () => {
    renderMenu();
    fireEvent.click(screen.getByText("Pobierz dane od nowa"));
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(data.resetLocalCache).not.toHaveBeenCalled();
  });

  it("a failed refresh offers „Ponów”, which runs it again", async () => {
    data.resetLocalCache.mockRejectedValueOnce(new Error("500")).mockResolvedValueOnce(undefined);
    renderMenu();
    fireEvent.click(screen.getByText("Pobierz dane od nowa"));
    fireEvent.click(screen.getByRole("button", { name: "Pobierz" }));
    await waitFor(() => expect(showRetryToast).toHaveBeenCalledOnce());
    const [message, retry] = vi.mocked(showRetryToast).mock.calls[0];
    expect(message).toBe("Nie udało się pobrać danych. Spróbuj ponownie.");
    await act(async () => retry());
    expect(data.resetLocalCache).toHaveBeenCalledTimes(2);
  });

  it("logout with unsynced changes asks in the app's dialog and goes on when confirmed", async () => {
    let answer: Promise<boolean> | undefined;
    auth.logout.mockImplementationOnce(async ({ confirmUnsynced }: { confirmUnsynced: (n: number) => Promise<boolean> }) => {
      answer = confirmUnsynced(2);
    });
    renderMenu();
    fireEvent.click(screen.getByText("Wyloguj się"));
    expect((await screen.findByRole("dialog")).textContent).toContain("(2)");
    fireEvent.click(screen.getByRole("button", { name: "Wyloguj" }));
    await expect(answer).resolves.toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("MenuScreen: Aplikacja", () => {
  it("puts the update check under Aplikacja, the version in the row", () => {
    renderMenu();
    expect(within(screen.getByRole("region", { name: "Aplikacja" })).getByText("Sprawdź aktualizację")).toBeTruthy();
    expect(screen.getByText(`Wersja ${__APP_VERSION__} · ${__APP_BUILD_DATE__}`)).toBeTruthy();
    expect(__APP_VERSION__).toMatch(/^\d+\.\d+\.\d+ \(\w+\)$/);
    expect(__APP_BUILD_DATE__).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
  });

  it.each([
    ["latest", "Masz najnowszą wersję"],
    ["offline", "Brak połączenia"],
  ] as const)("a %s check says „%s”", async (result, message) => {
    vi.mocked(checkForPwaUpdate).mockResolvedValueOnce(result);
    renderMenu();
    fireEvent.click(screen.getByText("Sprawdź aktualizację"));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(message));
    expect(screen.getByText("Sprawdź aktualizację")).toBeTruthy();
  });

  it("a found update turns the row into „Zainstaluj nową wersję”, which installs it", async () => {
    vi.mocked(checkForPwaUpdate).mockResolvedValueOnce("update");
    renderMenu();
    fireEvent.click(screen.getByText("Sprawdź aktualizację"));
    fireEvent.click(await screen.findByText("Zainstaluj nową wersję"));
    expect(applyPwaUpdate).toHaveBeenCalledOnce();
    expect(showToast).not.toHaveBeenCalled();
  });
});

describe("MenuScreen: sections (ADR 054)", () => {
  it("groups preferences, the user's data and the app; no lone Konto row", () => {
    renderMenu();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Trening i wygląd", "Twoje dane", "Samouczek", "Aplikacja"]);
    expect(within(screen.getByRole("region", { name: "Trening i wygląd" })).getByText("Trening")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Twoje dane" })).getByText("Pobierz dane od nowa")).toBeTruthy();
    expect(screen.queryByText("Waga")).toBeNull();
  });

  it("the profile card opens the account", () => {
    const onOpenAccount = vi.fn();
    render(<MenuScreen theme="dark" setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={onOpenAccount} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={onOpenAdmin} onRunTour={vi.fn()} />);
    fireEvent.click(screen.getByText("Profil, hasło, e-mail"));
    expect(onOpenAccount).toHaveBeenCalledOnce();
  });
});
