// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FeedbackModal } from "./FeedbackModal";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const stubFetch = (answer: () => Response) => {
  const mock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => answer());
  vi.stubGlobal("fetch", mock);
  return mock;
};

beforeEach(() => localStorage.setItem("gymgate_token", "token"));
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const fill = (text: string) => fireEvent.change(screen.getByLabelText("Treść"), { target: { value: text } });

describe("FeedbackModal (#104)", () => {
  it("sends type, trimmed message and the screen, then thanks the user", async () => {
    const fetchMock = stubFetch(() => json(201, { success: true, data: null }));
    render(<FeedbackModal isOpen onClose={() => {}} screen="stats" />);
    expect(screen.getByText(/będzie publiczne na GitHubie/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pomysł" }));
    fill("  Dodajcie ciemny motyw  ");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(screen.getByText("Dziękujemy! Zgłoszenie zostało wysłane.")).toBeTruthy());
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(/\/api\/feedback$/);
    const body = JSON.parse(init?.body as string);
    expect(body).toMatchObject({ type: "IDEA", message: "Dodajcie ciemny motyw", context: { client: "pwa", screen: "stats" } });
  });

  it("does not send a too short message", () => {
    const fetchMock = stubFetch(() => json(201, { success: true, data: null }));
    render(<FeedbackModal isOpen onClose={() => {}} screen="stats" />);
    fill(" a ");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    expect(screen.getByRole("alert").textContent).toBe("Opisz uwagę (co najmniej 3 znaki)");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the server error and keeps the typed text", async () => {
    stubFetch(() => json(429, { success: false, error: "Zbyt wiele zgłoszeń. Spróbuj ponownie później." }));
    render(<FeedbackModal isOpen onClose={() => {}} screen="plans" />);
    fill("Coś nie działa");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Zbyt wiele zgłoszeń. Spróbuj ponownie później."));
    expect((screen.getByLabelText("Treść") as HTMLTextAreaElement).value).toBe("Coś nie działa");
  });
});
