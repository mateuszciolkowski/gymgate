// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "fake-indexeddb/auto";
import { localStore } from "@/utils/localStore";
import { FEEDBACK_QUEUE_KEY, flushQueuedFeedback, LIMITED_FEEDBACK, QUEUED_FEEDBACK } from "./feedbackApi";
import { FeedbackModal } from "./FeedbackModal";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const stubFetch = (answer: () => Response) => {
  const mock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => answer());
  vi.stubGlobal("fetch", mock);
  return mock;
};

beforeEach(async () => {
  localStorage.setItem("gymgate_token", "token");
  await localStore.clear("metadata");
});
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

  it("has Anuluj next to Wyślij; Anuluj closes without sending (#142)", () => {
    const fetchMock = stubFetch(() => json(201, { success: true, data: null }));
    const onClose = vi.fn();
    render(<FeedbackModal isOpen onClose={onClose} screen="stats" />);
    expect(screen.getByRole("button", { name: "Wyślij" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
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
    stubFetch(() => json(500, { success: false, error: "Błąd serwera" }));
    render(<FeedbackModal isOpen onClose={() => {}} screen="plans" />);
    fill("Coś nie działa");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Błąd serwera"));
    expect((screen.getByLabelText("Treść") as HTMLTextAreaElement).value).toBe("Coś nie działa");
  });

  it("queues a report refused by the rate limit and says so; it goes out on a later flush (#157)", async () => {
    let limited = true;
    stubFetch(() => (limited ? json(429, { success: false, error: "Zbyt wiele zgłoszeń. Spróbuj ponownie później." }) : json(201, { success: true, data: null })));
    render(<FeedbackModal isOpen onClose={() => {}} screen="plans" />);
    fill("Kolejna uwaga");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(screen.getByText(LIMITED_FEEDBACK)).toBeTruthy());
    expect(await localStore.getMetadata<unknown[]>(FEEDBACK_QUEUE_KEY)).toHaveLength(1);
    expect(await flushQueuedFeedback()).toBe(0); // still limited: kept
    limited = false;
    expect(await flushQueuedFeedback()).toBe(1);
    expect(await localStore.getMetadata<unknown[]>(FEEDBACK_QUEUE_KEY)).toEqual([]);
  });

  it("queues a report sent with no connection and sends it once online (#144)", async () => {
    let online = false;
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => {
      if (!online) throw new TypeError("Failed to fetch");
      return json(201, { success: true, data: null });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<FeedbackModal isOpen onClose={() => {}} screen="trainings" />);
    fill("Wysłane bez internetu");
    fireEvent.click(screen.getByRole("button", { name: "Wyślij" }));
    await waitFor(() => expect(screen.getByText(QUEUED_FEEDBACK)).toBeTruthy());
    expect(await localStore.getMetadata<unknown[]>(FEEDBACK_QUEUE_KEY)).toHaveLength(1);

    expect(await flushQueuedFeedback()).toBe(0); // still offline: kept
    expect(await localStore.getMetadata<Array<{ attempts: number }>>(FEEDBACK_QUEUE_KEY)).toMatchObject([{ attempts: 1 }]);

    online = true;
    expect(await flushQueuedFeedback()).toBe(1);
    expect(await localStore.getMetadata<unknown[]>(FEEDBACK_QUEUE_KEY)).toEqual([]);
    const body = JSON.parse(fetchMock.mock.calls.at(-1)![1]?.body as string);
    expect(body).toMatchObject({ message: "Wysłane bez internetu", context: { client: "pwa", screen: "trainings" } });
  });

  it("drops a queued report the server refuses with 400 and keeps one hit by the rate limit (#144)", async () => {
    const body = (message: string) => ({ type: "BUG", message, context: { client: "pwa", appVersion: "1.0.0", platform: "x", screen: "s" } });
    await localStore.setMetadata(FEEDBACK_QUEUE_KEY, [
      { id: "1", body: body("bad"), createdAt: "2026-12-10T10:00:00.000Z", attempts: 0 },
      { id: "2", body: body("limited"), createdAt: "2026-12-10T10:00:01.000Z", attempts: 0 },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) =>
        JSON.parse(init?.body as string).message === "bad"
          ? json(400, { success: false, error: "Validation failed" })
          : json(429, { success: false, error: "Zbyt wiele zgłoszeń. Spróbuj ponownie później." }),
      ),
    );
    expect(await flushQueuedFeedback()).toBe(0);
    expect(await localStore.getMetadata<Array<{ id: string; attempts: number }>>(FEEDBACK_QUEUE_KEY)).toMatchObject([{ id: "2", attempts: 1 }]);
  });
});
