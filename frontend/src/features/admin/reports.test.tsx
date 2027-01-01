// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { showToast } from "@/utils/toast";
import type { FeedbackReport } from "./adminApi";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { Journal } from "./Journal";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ exercises: [] }) }));

const report = (over: Partial<FeedbackReport>): FeedbackReport => ({ number: 1, type: "IDEA", message: "Więcej motywów", client: "app", appVersion: "1.0.0", status: "OPEN", createdAt: "2026-12-30T10:00:00Z", url: "https://github.com/o/r/issues/1", ...over });
const idea = report({});
const bug = report({ number: 2, type: "BUG", message: "Nie działa\nwykres", client: "pwa", appVersion: null });
let refuse: string | null;

beforeEach(() => {
  api.mockReset();
  vi.mocked(showToast).mockReset();
  refuse = null;
  api.mockImplementation(async (url: string, method: string, body?: Partial<FeedbackReport>) => {
    if (refuse) throw new Error(refuse);
    if (method === "PATCH") return { ...(url.endsWith("/1") ? idea : bug), ...body };
    if (url.endsWith("state=open&page=1")) return { reports: [bug, idea], next: 2 };
    if (url.endsWith("state=open&page=2")) return { reports: [idea, report({ number: 3, message: "Starsze" })], next: null };
    if (url.endsWith("state=closed&page=1")) return { reports: [report({ number: 4, message: "Stare", status: "REJECTED" })], next: null };
    return { entries: [], next: null };
  });
});
afterEach(cleanup);

/** The journal with the question about unsaved text, as in the app. */
function Panel() {
  const { requestLeave, dialog } = useLeaveGuard();
  return <><Journal requestLeave={requestLeave} />{dialog}</>;
}
const openReports = async () => {
  render(<Panel />);
  fireEvent.click(screen.getByRole("tab", { name: "Zgłoszenia" }));
  await waitFor(() => expect(screen.queryByText("Wczytywanie…")).toBeNull());
};
const card = (n: number) => within(screen.getByTestId(`report-${n}`));
const order = () => screen.queryAllByTestId(/^report-/).map((e) => e.dataset.testid);
const sent = () => api.mock.calls.filter(([, method]) => method === "PATCH").map(([url, , body]) => [String(url).split("/api/admin")[1], body]);

it("shows what was sent, from where, and the way to GitHub", async () => {
  await openReports();
  expect(card(2).getByText("Błąd")).toBeTruthy();
  expect(card(2).getByText(/Nie działa/).textContent).toBe("Nie działa\nwykres");
  expect(card(1).getByText(/Aplikacja 1\.0\.0/)).toBeTruthy();
  expect(card(1).getByRole("link", { name: "Otwórz na GitHubie" }).getAttribute("href")).toBe(idea.url);
});

it("marks one as done without a question, and takes it back to its place", async () => {
  await openReports();
  fireEvent.click(card(2).getByRole("button", { name: "Zrobione" }));
  await waitFor(() => expect(order()).toEqual(["report-1"]));
  const [text, undo] = vi.mocked(showToast).mock.calls[0]!;
  expect(text).toBe("Zrobione");
  await act(async () => undo!.onPress());
  await waitFor(() => expect(order()).toEqual(["report-2", "report-1"]));
  expect(sent()).toEqual([["/feedback/2", { status: "DONE" }], ["/feedback/2", { status: "OPEN" }]]);
});

it("rejects one, and restores a closed one", async () => {
  await openReports();
  fireEvent.click(card(1).getByRole("button", { name: "Odrzuć" }));
  await waitFor(() => expect(order()).toEqual(["report-2"]));
  fireEvent.click(screen.getByRole("button", { name: "Zamknięte" }));
  expect((await screen.findByTestId("report-4")).textContent).toContain("Odrzucone");
  fireEvent.click(card(4).getByRole("button", { name: "Przywróć do zrobienia" }));
  await waitFor(() => expect(sent()).toEqual([["/feedback/1", { status: "REJECTED" }], ["/feedback/4", { status: "OPEN" }]]));
});

it("loads older ones without repeating any", async () => {
  await openReports();
  fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
  await waitFor(() => expect(order()).toEqual(["report-2", "report-1", "report-3"]));
  expect(screen.queryByRole("button", { name: "Pokaż starsze" })).toBeNull();
});

it("keeps the report when GitHub refuses, and offers to try the list again", async () => {
  await openReports();
  refuse = "Nie udało się zapisać zmiany na GitHubie. Spróbuj ponownie.";
  fireEvent.click(card(1).getByRole("button", { name: "Zrobione" }));
  await waitFor(() => expect(showToast).toHaveBeenCalledWith(refuse));
  expect(order()).toEqual(["report-2", "report-1"]);
  fireEvent.click(screen.getByRole("button", { name: "Zamknięte" }));
  expect((await screen.findByRole("alert")).textContent).toContain(refuse);
  refuse = null;
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  expect(await screen.findByTestId("report-4")).toBeTruthy();
});

it("describes a report better in its card, and takes it back", async () => {
  await openReports();
  fireEvent.click(card(1).getByRole("button", { name: "Edytuj" }));
  const save = () => card(1).getByRole("button", { name: "Zapisz" }) as HTMLButtonElement;
  const field = card(1).getByLabelText("Opis") as HTMLTextAreaElement;
  expect(field.value).toBe("Więcej motywów");
  expect(save().disabled).toBe(true);
  expect(card(1).queryByRole("button", { name: "Zrobione" })).toBeNull();
  fireEvent.change(field, { target: { value: "Dwa ciemne motywy\nzielony i niebieski " } });
  fireEvent.click(save());
  // The text stands in the field too, so the field has to go first.
  await waitFor(() => expect(card(1).queryByLabelText("Opis")).toBeNull());
  expect(card(1).getByText(/Dwa ciemne motywy/)).toBeTruthy();
  await act(async () => vi.mocked(showToast).mock.calls[0]![1]!.onPress());
  expect(sent()).toEqual([["/feedback/1", { message: "Dwa ciemne motywy\nzielony i niebieski" }], ["/feedback/1", { message: "Więcej motywów" }]]);
});

it("keeps the typed text when saving fails, and asks before it is lost", async () => {
  await openReports();
  fireEvent.click(card(1).getByRole("button", { name: "Edytuj" }));
  fireEvent.change(card(1).getByLabelText("Opis"), { target: { value: "Lepszy opis" } });
  refuse = "Nie udało się zapisać zmiany na GitHubie. Spróbuj ponownie.";
  fireEvent.click(card(1).getByRole("button", { name: "Zapisz" }));
  await waitFor(() => expect(showToast).toHaveBeenCalledWith(refuse));
  for (const way of [() => screen.getByRole("button", { name: "Zamknięte" }), () => screen.getByRole("tab", { name: "Użytkownicy" }), () => card(2).getByRole("button", { name: "Edytuj" }), () => card(1).getByRole("button", { name: "Anuluj" })]) {
    await waitFor(() => expect((way() as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(way());
    const dialog = await screen.findByRole("dialog");
    expect((card(1).getByLabelText("Opis") as HTMLTextAreaElement).value).toBe("Lepszy opis");
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  }
});
