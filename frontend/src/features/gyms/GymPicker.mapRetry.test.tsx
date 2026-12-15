// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GymPicker } from "./GymPicker";

const { mapLoad } = vi.hoisted(() => ({ mapLoad: { fail: true } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { isAdmin: false, defaultGymId: null } }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: [], isOnline: true }) }));
vi.mock("@/utils/gyms", async (load) => ({ ...(await load<typeof import("@/utils/gyms")>()), useGyms: () => [] }));
// The first import fails (deploy removed the chunk, flaky link); the next one works.
vi.mock("./GymMap", () => {
  if (mapLoad.fail) {
    mapLoad.fail = false;
    throw new Error("Failed to fetch dynamically imported module");
  }
  return { default: () => <p>mapa działa</p> };
});

describe("GymPicker map import", () => {
  it("tries the map import again on the next opening after a failure", async () => {
    render(<GymPicker value={{ gymId: null, gymName: "" }} onPick={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Mapa" }));
    expect(await screen.findByText("Nie udało się wczytać mapy. Wyszukiwarka działa dalej.")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Mapa" }));
    expect(await screen.findByText("mapa działa")).toBeTruthy();
  });
});
