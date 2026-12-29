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
  render(<MenuScreen theme="dark" setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={onOpenAdmin} />);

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

  it("shows „Narzędzia administratora” only to an admin (ADR 107)", () => {
    renderMenu();
    expect(screen.queryByText("Narzędzia administratora")).toBeNull();
    cleanup();
    Object.assign(auth.user, { isAdmin: true });
    renderMenu();
    fireEvent.click(screen.getByText("Narzędzia administratora"));
    expect(onOpenAdmin).toHaveBeenCalledOnce();
    Object.assign(auth.user, { isAdmin: false });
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

describe("MenuScreen: sections (ADR 139)", () => {
  it("groups the training, the app, the coach and the user's data; no lone Konto row", () => {
    renderMenu();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Trening", "Aplikacja", "Trener", "Twoje dane"]);
    expect(within(screen.getByRole("region", { name: "Trening" })).getByText("Cel i waga")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Twoje dane" })).getByText("Pobierz dane od nowa")).toBeTruthy();
    expect(screen.queryByText("Waga")).toBeNull();
  });

  it("the profile card opens the account", () => {
    const onOpenAccount = vi.fn();
    render(<MenuScreen theme="dark" setTheme={vi.fn()} followSystem={false} setFollowSystem={vi.fn()} onOpenAccount={onOpenAccount} onOpenTraining={vi.fn()} onOpenKnowledge={vi.fn()} onOpenClients={vi.fn()} onOpenAdmin={onOpenAdmin} />);
    fireEvent.click(screen.getByText("Profil, hasło, e-mail"));
    expect(onOpenAccount).toHaveBeenCalledOnce();
  });
});
