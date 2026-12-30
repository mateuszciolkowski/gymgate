// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { addGym } from "@/utils/gyms";
import { GymPicker } from "./GymPicker";

const { data, gyms } = vi.hoisted(() => ({
  data: { workouts: [], isOnline: true },
  gyms: [
    { id: "far", name: "Gdańsk", latitude: 54.352, longitude: 18.6466 },
    { id: "near", name: "Mokotów", website: "https://sila.pl", latitude: 52.1805, longitude: 21.0029 },
  ],
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { isAdmin: false, defaultGymId: null } }) }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/utils/gyms", async (load) => ({ ...(await load<typeof import("@/utils/gyms")>()), useGyms: () => gyms, addGym: vi.fn() }));
// jsdom has no WebGL: the stand-in lists the gyms it was given as markers.
vi.mock("./GymMap", () => ({
  default: (p: { gyms: typeof gyms; onPick: (g: unknown) => void }) => p.gyms.map((g) => <button key={g.id} data-testid={`marker-${g.id}`} onClick={() => p.onPick(g)} />),
}));

const setup = () => {
  const onPick = vi.fn();
  render(<GymPicker value={{ gymId: null, gymName: "" }} onPick={onPick} />);
  return onPick;
};
const stubLocation = (getCurrentPosition: Geolocation["getCurrentPosition"]) => vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  data.isOnline = true;
});

describe("GymPicker map and nearby (#250)", () => {
  it("a marker picks the gym", async () => {
    const onPick = setup();
    fireEvent.click(screen.getByText("Mapa"));
    fireEvent.click(await screen.findByTestId("marker-near"));
    expect(onPick).toHaveBeenCalledWith({ gymId: "near", gymName: "Mokotów" });
  });

  it("links to the page of the chosen gym only when it has one (ADR 164)", () => {
    const { rerender } = render(<GymPicker value={{ gymId: "near", gymName: "Mokotów" }} onPick={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Strona siłowni" }).getAttribute("href")).toBe("https://sila.pl");
    rerender(<GymPicker value={{ gymId: "far", gymName: "Gdańsk" }} onPick={vi.fn()} />);
    expect(screen.queryByRole("link", { name: "Strona siłowni" })).toBeNull();
  });

  it("lists the nearest gyms first after consent and opens the map", async () => {
    stubLocation((ok) => ok({ coords: { latitude: 52.2297, longitude: 21.0122 } } as GeolocationPosition));
    setup();
    fireEvent.click(screen.getByText("W pobliżu"));
    const near = screen.getByText("5,5 km");
    expect(near.compareDocumentPosition(screen.getByText("284 km")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await screen.findByTestId("marker-near")).toBeTruthy();
  });

  it("works without consent and without the internet", () => {
    data.isOnline = false;
    stubLocation((_ok, fail) => fail?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
    setup();
    fireEvent.click(screen.getByText("W pobliżu"));
    expect(screen.queryByText(/km$/)).toBeNull();
    fireEvent.click(screen.getByText("Mapa"));
    expect(screen.getByText("Mapa wymaga internetu. Wyszukiwarka działa dalej.")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Nazwa, ulica albo miasto"), { target: { value: "mokotow" } });
    expect(screen.getByText("Mokotów")).toBeTruthy();
  });
});

describe("GymPicker add gym (#208)", () => {
  it("shows a rejected save under the name field, not in a toast, and clears it on typing", async () => {
    vi.mocked(addGym).mockRejectedValueOnce(new Error("Siłownia o tej nazwie już istnieje"));
    setup();
    fireEvent.change(screen.getByPlaceholderText("Nazwa, ulica albo miasto"), { target: { value: "Garaż" } });
    fireEvent.click(screen.getByText("+ Dodaj siłownię"));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj" }));
    const error = await screen.findByRole("alert");
    expect(error.textContent).toBe("Siłownia o tej nazwie już istnieje");
    const name = screen.getByLabelText("Nazwa siłowni");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-describedby")).toBe(error.id);
    fireEvent.change(name, { target: { value: "Garaż 2" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
