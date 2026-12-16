// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { showRetryToast, showToast } from "@/utils/toast";
import { MenuScreen } from "./MenuScreen";

const { auth, data } = vi.hoisted(() => ({
  auth: { user: { firstName: "Jan", lastName: "Kowalski", email: "jan@example.com" }, logout: vi.fn() },
  data: { workouts: [], resetLocalCache: vi.fn() },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/contexts/data", async (load) => ({ ...(await load<typeof import("@/contexts/data")>()), useData: () => data }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));

const renderMenu = () =>
  render(<MenuScreen theme="dark" setTheme={vi.fn()} onOpenAccount={vi.fn()} onOpenTraining={vi.fn()} />);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("MenuScreen (#208)", () => {
  it("asks before refreshing local data in the app's dialog, not window.confirm", async () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    data.resetLocalCache.mockResolvedValueOnce(undefined);
    renderMenu();
    fireEvent.click(screen.getByText("Odśwież dane lokalne"));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog").textContent).toContain("Pobrać świeże dane z serwera");
    fireEvent.click(screen.getByRole("button", { name: "Odśwież" }));
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Pomyślnie zsynchronizowano dane z serwerem."));
    expect(data.resetLocalCache).toHaveBeenCalledOnce();
  });

  it("cancelling the dialog refreshes nothing", () => {
    renderMenu();
    fireEvent.click(screen.getByText("Odśwież dane lokalne"));
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(data.resetLocalCache).not.toHaveBeenCalled();
  });

  it("a failed refresh offers „Ponów”, which runs it again", async () => {
    data.resetLocalCache.mockRejectedValueOnce(new Error("500")).mockResolvedValueOnce(undefined);
    renderMenu();
    fireEvent.click(screen.getByText("Odśwież dane lokalne"));
    fireEvent.click(screen.getByRole("button", { name: "Odśwież" }));
    await waitFor(() => expect(showRetryToast).toHaveBeenCalledOnce());
    const [message, retry] = vi.mocked(showRetryToast).mock.calls[0];
    expect(message).toBe("Nie udało się zresetować lokalnych danych.");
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
