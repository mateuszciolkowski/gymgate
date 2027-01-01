// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PersonSettings, SettingsChange } from "@/utils/personSettings";
import { withChange } from "@/utils/personSettings";
import { ClientSettings, ExerciseSettingsCard } from "./ClientSettings";
import type { PersonApi } from "./coachApi";
import { SettingsChangedCard } from "./SettingsChangedCard";

const toast = vi.hoisted(() => vi.fn());
vi.mock("@/utils/toast", () => ({ showToast: toast }));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "trener", defaultGymId: "coachs" } }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: [], isOnline: true }) }));
vi.mock("@/utils/gyms", () => ({ addGym: vi.fn(), recentGymIds: () => [], useGyms: () => [{ id: "shared", name: "Siła", creatorUserId: null }, { id: "coachs", name: "Garaż trenera", creatorUserId: "trener" }] }));

let server: PersonSettings;
const sent: SettingsChange[] = [];
const api = {
  settings: vi.fn(async () => structuredClone(server)),
  saveSettings: vi.fn(async (_id: string, change: SettingsChange) => {
    sent.push(change);
    server = withChange(server, change);
    return structuredClone(server);
  }),
};
const personApi = api as unknown as PersonApi;
beforeEach(() => {
  server = { hintSettings: null, trainingSettings: null, weeklyGoals: null, timedExercises: null };
  sent.length = 0;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const on = (name: string) => screen.getByRole("switch", { name }).getAttribute("aria-checked") === "true";
const pick = (group: string, option: string) => fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name: option }));

it("shows the person's settings; every tap is saved at once and sends only itself", async () => {
  server.trainingSettings = { plates: true };
  render(<ClientSettings clientId="ola" api={personApi} role="coach" />);
  await screen.findByText("Zapas powtórzeń");
  expect([on("Talerze na sztangę"), on("Zapas powtórzeń"), on("Podpowiedzi ciężaru")]).toEqual([true, false, false]);
  expect(screen.queryByText("Zasady podpowiedzi")).toBeNull();

  fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi ciężaru" }));
  expect(on("Podpowiedzi ciężaru")).toBe(true); // before the answer
  pick("Zakres powtórzeń", "6-8");
  fireEvent.click(screen.getByRole("switch", { name: "Odliczanie przerwy" }));
  pick("Czas przerwy", "120 s");
  pick("Cel tygodniowy", "3");
  await waitFor(() => expect(sent).toHaveLength(5));
  expect(sent.slice(0, 4)).toEqual([{ hintSettings: { enabled: true } }, { hintSettings: { commonRange: { repMin: 6, repMax: 8 } } }, { trainingSettings: { restEnabled: true } }, { trainingSettings: { restSeconds: 120 } }]);
  expect(sent[4]!.weeklyGoals).toMatchObject([{ week: 0, goal: 1 }, { goal: 3 }]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("a change that was not saved goes back to what the person has, and says so", async () => {
  render(<ClientSettings clientId="ola" api={personApi} role="admin" />);
  fireEvent.click(await screen.findByRole("switch", { name: "Zapas powtórzeń" }));
  await waitFor(() => expect(sent).toHaveLength(1));
  api.saveSettings.mockRejectedValueOnce(new Error("Brak połączenia"));
  fireEvent.click(screen.getByRole("switch", { name: "Serie rozgrzewkowe" }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith("Nie zapisano. Brak połączenia"));
  await waitFor(() => expect([on("Zapas powtórzeń"), on("Serie rozgrzewkowe")]).toEqual([true, false]));
});

it("settings that cannot be read give the reason and another try", async () => {
  api.settings.mockRejectedValueOnce(new Error("Ta osoba nie jest Twoim podopiecznym"));
  render(<ClientSettings clientId="ola" api={personApi} role="coach" />);
  await screen.findByText("Ta osoba nie jest Twoim podopiecznym");
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  await screen.findByText("Zapas powtórzeń");
});

it("weight and gym: a note without the consent, both in place with it (ADR 175)", async () => {
  const first = render(<ClientSettings clientId="ola" api={personApi} role="coach" />);
  await screen.findByText(/Wagi i siłowni nie widzisz/);
  first.unmount();

  server.gym = { defaultGym: null, own: [{ id: "own", name: "Piwnica Oli" }] };
  server.bodyWeights = [{ date: "2026-12-01", kg: 81.5 }, { date: "2026-12-08", kg: 80 }];
  render(<ClientSettings clientId="ola" api={personApi} role="coach" />);
  await screen.findByText("80 kg, 08.12.2026");
  const field = () => screen.getByLabelText("Waga w kg") as HTMLInputElement;
  fireEvent.click(screen.getByRole("button", { name: "Popraw wpis 01.12.2026", hidden: true }));
  expect(field().value).toBe("81,5");
  expect(document.activeElement).toBe(field()); // the field may be off the screen
  fireEvent.change(field(), { target: { value: "8" } });
  fireEvent.click(screen.getByText("Zapisz wagę"));
  expect(screen.getByText("Podaj wagę od 20 do 400 kg (co 0,1 kg)")).toBeTruthy();
  fireEvent.change(field(), { target: { value: "82,3" } });
  fireEvent.click(screen.getByText("Zapisz wagę"));
  await waitFor(() => expect(sent).toEqual([{ bodyWeight: { date: "2026-12-01", kg: 82.3 } }]));
  fireEvent.click(screen.getByLabelText("Usuń wpis 08.12.2026"));
  expect(screen.queryByLabelText("Usuń wpis 08.12.2026")).toBeNull();
  fireEvent.click(screen.getByText("Cofnij"));
  expect(screen.getByLabelText("Usuń wpis 08.12.2026")).toBeTruthy();

  const row = screen.getByText("Domyślna siłownia").closest("details")!;
  row.open = true;
  fireEvent(row, new Event("toggle"));
  await screen.findByText("Piwnica Oli");
  expect(screen.queryByText("Garaż trenera")).toBeNull(); // the coach's own gym
  expect(screen.queryByText("+ Dodaj siłownię")).toBeNull();
  fireEvent.change(screen.getByLabelText("Szukaj siłowni"), { target: { value: "garaż" } });
  expect(screen.queryByText("Garaż trenera")).toBeNull();
  fireEvent.change(screen.getByLabelText("Szukaj siłowni"), { target: { value: "siła" } });
  fireEvent.click(screen.getByText("Siła"));
  await waitFor(() => expect(sent.at(-1)).toEqual({ defaultGymId: "shared" }));
  expect(screen.getByText("Siła").closest("summary")).toBeTruthy(); // named in the closed row
});

it("an admin has the gym without a weight or a note about it", async () => {
  server.gym = { defaultGym: { id: "shared", name: "Siła" }, own: [] };
  render(<ClientSettings clientId="ola" api={personApi} role="admin" />);
  expect(await screen.findByText("Siła")).toBeTruthy();
  expect(screen.queryByText("Waga")).toBeNull();
  expect(screen.queryByText(/nie widzisz/)).toBeNull();
});

it("one exercise: nothing is read before it opens, the default takes the own choice away", async () => {
  server.hintSettings = { enabled: true, sets: { s: 5 } };
  const { container } = render(<ExerciseSettingsCard clientId="ola" api={personApi} exercise={{ id: "s", name: "Przysiad", bodyweight: false, timed: false }} />);
  expect(api.settings).not.toHaveBeenCalled();
  const details = container.querySelector("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  await screen.findByText("Liczba serii");
  pick("Liczba serii", "3");
  pick("Zakres powtórzeń", "8-12");
  fireEvent.click(screen.getByRole("switch", { name: "Podpowiedzi przy tym ćwiczeniu" }));
  pick("Co zapisuje w serii", "Czas");
  await waitFor(() => expect(sent).toEqual([{ hintSettings: { sets: { s: null } } }, { hintSettings: { ranges: { s: { repMin: 8, repMax: 12 } } } }, { hintSettings: { muted: { s: true } } }, { exerciseTimed: { exerciseId: "s", timed: true } }]));
  expect(screen.queryByText("Zakres powtórzeń")).toBeNull();
});

it("the trainee's card names the changes, the rest on demand", () => {
  const accept = vi.fn();
  const changes = ["reserve", "warmUp", "plates", "restEnabled", "weightTracking"].map((key) => ({ key, before: null, after: true }));
  render(<SettingsChangedCard notices={[{ id: "n", coachName: "Mateusz Kowal", changes, createdAt: "" }]} onAccept={accept} />);
  expect(screen.getByText("Trener zmienił ustawienia")).toBeTruthy();
  expect(screen.getByText("Zapas powtórzeń: włączony")).toBeTruthy();
  expect(screen.queryByText("Zapisywanie wagi: włączone")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Pokaż resztę (1)" }));
  expect(screen.getByText("Zapisywanie wagi: włączone")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Akceptuj" }));
  expect(accept).toHaveBeenCalled();
});
