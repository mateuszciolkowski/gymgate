// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { showToast } from "@/utils/toast";
import { PushRow } from "./PushRow";

const push = vi.hoisted(() => ({ state: "off", pushKey: vi.fn(), pushState: vi.fn(), turnPushOn: vi.fn(), turnPushOff: vi.fn() }));
vi.mock("@/utils/push", () => push);
vi.mock("@/utils/toast", () => ({ showToast: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "ola" } }) }));

beforeEach(() => {
  push.state = "off";
  push.pushKey.mockResolvedValue("K");
  push.pushState.mockImplementation(async () => push.state);
  push.turnPushOn.mockImplementation(async () => void (push.state = "on"));
  push.turnPushOff.mockImplementation(async () => void (push.state = "off"));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const row = () => screen.findByRole("button", { name: /Powiadomienia o zmianach planu/ });

it("says whether it is on and a tap changes it", async () => {
  render(<PushRow hasCoach />);
  expect((await row()).textContent).toContain("Wyłączone");
  fireEvent.click(await row());
  expect(push.turnPushOn).toHaveBeenCalledWith("ola", "K"); // straight from the tap: Safari refuses a later question
  expect(await screen.findByText("Włączone")).toBeTruthy();
  fireEvent.click(await row());
  expect(await screen.findByText("Wyłączone")).toBeTruthy();
});

it("a failure says why and stays off", async () => {
  push.turnPushOn.mockRejectedValue(new Error("Brak połączenia"));
  render(<PushRow hasCoach />);
  fireEvent.click(await row());
  await vi.waitFor(() => expect(showToast).toHaveBeenCalledWith("Brak połączenia"));
  expect(screen.getByText("Wyłączone")).toBeTruthy();
});

it.each([
  ["install", "Do ekranu początkowego"],
  ["blocked", "w ustawieniach przeglądarki"],
])("%s explains what to do instead of asking", async (state, text) => {
  push.state = state;
  render(<PushRow hasCoach />);
  fireEvent.click(await row());
  expect(screen.getByRole("dialog").textContent).toContain(text);
  expect(push.turnPushOn).not.toHaveBeenCalled();
});

it("shows nothing when the browser or the server cannot do it", async () => {
  push.state = "unsupported";
  const { container } = render(<PushRow hasCoach />);
  await act(async () => undefined);
  expect(container.textContent).toBe("");
});

it("after allowing notifications in the browser's settings the row works without leaving the screen", async () => {
  push.state = "blocked";
  render(<PushRow hasCoach />);
  await row();
  push.state = "off";
  fireEvent(document, new Event("visibilitychange"));
  expect(await screen.findByText("Wyłączone")).toBeTruthy();
});

it("without a coach it stays only while on, so it can always be turned off", async () => {
  push.state = "on";
  render(<PushRow hasCoach={false} />);
  fireEvent.click(await row());
  await vi.waitFor(() => expect(screen.queryByRole("button")).toBeNull());
  expect(push.turnPushOff).toHaveBeenCalled();
});
