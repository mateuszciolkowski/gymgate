// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyPwaUpdate } from "@/utils/pwaUpdate";
import { UpdateBanner } from "./UpdateBanner";

vi.mock("@/utils/pwaUpdate", () => ({
  applyPwaUpdate: vi.fn(() => new Promise(() => undefined)),
  subscribePwaUpdate: (cb: (needRefresh: boolean) => void) => {
    cb(true);
    return () => undefined;
  },
}));

afterEach(cleanup);

it("answers the tap at once and installs only once", () => {
  render(<UpdateBanner />);
  fireEvent.click(screen.getByRole("button", { name: "Odśwież" }));
  const busy = screen.getByRole("button", { name: "Odświeżanie…" }) as HTMLButtonElement;
  expect(busy.disabled).toBe(true);
  fireEvent.click(busy);
  expect(applyPwaUpdate).toHaveBeenCalledTimes(1);
});
