// @vitest-environment jsdom
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { lazyScreen, preloadScreens } from "./lazyScreen";

const Counter = ({ name }: { name: string }) => {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{`${name} ${n}`}</button>;
};

it("loads the screen once, keeps its state when the props change, and is there at once the next time (#477)", async () => {
  const load = vi.fn(async () => Counter);
  const Screen = lazyScreen(load);
  const { rerender, unmount } = render(<Screen name="a" />);
  expect(screen.getByRole("status")).toBeTruthy();
  fireEvent.click(await screen.findByText("a 0"));
  rerender(<Screen name="b" />);
  expect(screen.getByText("b 1")).toBeTruthy();
  unmount();
  render(<Screen name="c" />);
  expect(screen.getByText("c 0")).toBeTruthy();
  expect(load).toHaveBeenCalledOnce();
});

it("shows a message when the file cannot be fetched and tries again on the next opening", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(Counter);
  const Screen = lazyScreen<{ name: string }>(load);
  const { unmount } = render(<Screen name="a" />);
  expect((await screen.findByRole("alert")).textContent).toContain("Nie udało się wczytać tego ekranu");
  unmount();
  render(<Screen name="a" />);
  expect(await screen.findByText("a 0")).toBeTruthy();
});

it("preloading fetches every screen and survives a failed one", async () => {
  const failing = vi.fn().mockRejectedValue(new Error("offline"));
  const Screen = lazyScreen(async () => Counter);
  lazyScreen(failing);
  await act(() => preloadScreens());
  expect(failing).toHaveBeenCalled();
  render(<Screen name="p" />);
  expect(screen.getByText("p 0")).toBeTruthy();
});
