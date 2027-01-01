// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AdminBar } from "@/components/app/AdminBar";
import { AdminNavigation, type AdminTab } from "@/components/navigation/AdminNavigation";
import { useState } from "react";
import { AdminPanel } from "./AdminPanel";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "boss", isAdmin: true } }) }));
const data = vi.hoisted(() => ({ exercises: [] as unknown[], plans: [] as unknown[], isLoading: false, isOnline: true, syncNow: vi.fn(async () => undefined) }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));

const anna = { userId: "a", firstName: "Anna", lastName: "Kowalska", email: "anna@example.com", isAdmin: false, lastWorkoutAt: "2026-12-20T10:00:00.000Z", workoutCount: 3, activePlanName: "FBW", deletionRequestedAt: null as string | null };
const exercise = { id: "s", name: "Przysiad", muscleGroups: ["LEGS"], muscles: [], creator: null, creatorUserId: null };
const plan = { id: "p", name: "FBW", programId: null, creatorUserId: "a", updatedAt: "2026-12-20T10:00:00.000Z", currentVersion: 1, items: [{ id: "i", exerciseId: "s", orderInPlan: 0, exercise, alternativeExerciseIds: [] }] };
const workout = { id: "w", workoutName: "Trening A", workoutDate: "2026-12-20T10:00:00.000Z", status: "COMPLETED", items: [{ id: "wi", exercise, sets: [{ id: "x", weight: 60, repetitions: 8 }] }] };

const solo = { ...plan, id: "solo", name: "Solo" };
const ready = { ...plan, id: "r", name: "Góra dół", creatorUserId: null, audience: "FEMALE" };

const opened = vi.fn();
const view = vi.hoisted(() => vi.fn());
vi.mock("@/utils/gymPhoto", async (load) => ({ ...(await load<typeof import("@/utils/gymPhoto")>()), shrinkPhoto: vi.fn(async () => "/9j/abc"), photoWithThumb: vi.fn(async () => ({ image: "mine", thumb: "mini" })) }));
vi.mock("@/utils/viewAs", () => ({ openView: view, DB_NAME: "x", viewedUserId: null }));
const findAddress = vi.hoisted(() => vi.fn(async (_street: string, city: string) => (city === "Łódź" ? { latitude: 51.7, longitude: 19.4 } : { latitude: 54.35, longitude: 18.6 })));
vi.mock("@/utils/findAddress", () => ({ findAddress }));
vi.mock("@/features/gyms/PinMap", () => ({ default: ({ position, onChange }: { position: { latitude: number } | null; onChange: (p: object) => void }) => <button type="button" onClick={() => onChange({ latitude: 54.4, longitude: 18.6 })}>{position?.latitude}</button> }));
const gyms = vi.hoisted(() => ({ saveGym: vi.fn(async () => undefined), deleteGym: vi.fn(async () => undefined), addGym: vi.fn(async () => undefined) }));
vi.mock("@/utils/gyms", () => ({ ...gyms, refreshGyms: vi.fn(), useGyms: () => [{ id: "g", name: "Siła", city: "Łódź", creatorUserId: null }, { id: "own", name: "Siła domowa", creatorUserId: "boss" }] }));

let people: () => Promise<unknown>;
const hack = { ...exercise, id: "h", name: "Hack przysiad", photos: [] as object[], creatorUserId: "a" as string | null, author: { userId: "a", name: "Jan Nowak" } as object | null, workoutCount: 12, planCount: 2 };
const squat = { ...exercise, photos: [{ id: "f", photoStage: "START", photoUrl: "exercise-photos/s.jpeg" }], author: null, workoutCount: 90 };
const exercisesAnswer = (url: string) => {
  if (url.endsWith("/exercises")) return { exercises: [hack, squat] };
  if (url.endsWith("/merge")) return { ...squat, workoutCount: 102 };
  if (url.endsWith("/share")) return { ...hack, author: null, creatorUserId: null };
  if (url.endsWith("/photos/START")) return { ...hack, photos: [{ id: "n", photoStage: "START", photoUrl: "exercise-photos/h.jpeg" }] };
  return { ...hack, name: "Hack squat" };
};
const calls = () => api.mock.calls.map(([url]) => String(url).split("/api/admin")[1]);

beforeEach(() => {
  api.mockReset();
  localStorage.clear();
  data.exercises = [exercise];
  data.plans = [ready];
  people = async () => ({ users: [anna], more: false });
  api.mockImplementation(async (url: string) => {
    if (url.includes("/users?")) return people();
    if (url.endsWith("/users/a")) return { user: anna, plans: [plan, solo], activePlanKey: "p", exercises: [], changedByClient: {}, workouts: [workout] };
    if (url.endsWith("/settings")) return { hintSettings: null, trainingSettings: { reserve: true }, weeklyGoals: null, timedExercises: null };
    if (url.endsWith("/publish")) return { planKey: "p", version: null, noticeId: "n" };
    if (url.includes("/users/a/")) return null;
    if (url.includes("/exercises")) return exercisesAnswer(url);
    return { entries: [{ id: "l", action: "PLAN_DELETED", planName: "FBW", createdAt: "2026-12-20T10:00:00.000Z", adminName: "Mateusz C", subjectName: null }] };
  });
});
afterEach(cleanup);

const created = vi.fn();
const added = vi.fn();
/** The panel with the menu and the bar that stand around it in the app. */
function Tools({ personId }: { personId?: string }) {
  const [tab, setTab] = useState<AdminTab>("people");
  return (
    <>
      <AdminBar onExit={vi.fn()} />
      <AdminPanel tab={tab} requestLeave={(go) => go()} onEditPlan={opened} onCreatePlan={created} onAddExercise={added} openPersonId={personId} />
      <AdminNavigation active={tab} onChange={setTab} />
    </>
  );
}

const openAnna = async () => {
  render(<Tools />);
  fireEvent.click(await screen.findByText("Anna Kowalska"));
  await screen.findByRole("heading", { name: "FBW" });
};
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("[data-plan]") as HTMLElement);
const sent = () => api.mock.calls.filter(([, method]) => method !== "GET").map(([url, method, body]) => [method, String(url).split("/api/admin")[1], body]);

it("finds a person and shows plans and workouts; looking changes nothing", async () => {
  await openAnna();
  expect(screen.getByText("anna@example.com")).toBeTruthy();
  expect(card("FBW").getByText("Aktywny")).toBeTruthy();
  expect(card("FBW").getByText("Przysiad")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Zakończ współpracę" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Postępy" }));
  expect(await screen.findByText("Trening A")).toBeTruthy();
  expect(sent()).toEqual([]);
});

it("changes a person's plan through the admin's address, with words that fit an admin (ADR 108)", async () => {
  await openAnna();
  fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
  fireEvent.change(await screen.findByLabelText("Nazwa planu"), { target: { value: "FBW Ania" } });
  expect(Object.keys(localStorage)).toEqual(["gymgate_coach_draft:admin-boss:a:p"]);
  fireEvent.click(screen.getByRole("button", { name: /^Wyślij tej osobie/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("Tak zobaczy to ta osoba")).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Wyślij" }));
  await screen.findByRole("heading", { name: "Solo" });
  expect(sent()).toEqual([["POST", "/users/a/plans/publish", expect.objectContaining({ planKey: "p", name: "FBW Ania", base: [{ id: "p", updatedAt: plan.updatedAt }] })]]);
  expect(localStorage).toHaveLength(0);
});

it("gives a ready plan, sets another one active and deletes after a question", async () => {
  await openAnna();
  fireEvent.click(card("Solo").getByRole("button", { name: "Ustaw jako aktywny" }));
  await waitFor(() => expect(sent()).toEqual([["POST", "/users/a/active-plan", { planKey: "solo" }]]));
  fireEvent.click(card("Solo").getByRole("button", { name: "Więcej" }));
  fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
  expect(sent()).toHaveLength(1);
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Usuń plan" }));
  await waitFor(() => expect(sent()[1]).toEqual(["DELETE", "/users/a/plans/solo", undefined]));
  fireEvent.click(screen.getByRole("button", { name: "Użyj gotowego planu" }));
  fireEvent.click(screen.getByRole("button", { name: "Góra dół" }));
  expect((await screen.findByLabelText("Nazwa planu") as HTMLInputElement).value).toBe("Góra dół");
});

it("searches after typing and says when nobody matches", async () => {
  render(<Tools />);
  await screen.findByText("Anna Kowalska");
  people = async () => ({ users: [], more: false });
  fireEvent.change(screen.getByLabelText("Imię, nazwisko lub e-mail"), { target: { value: "zen & x" } });
  expect(await screen.findByText("Nie ma takiej osoby")).toBeTruthy();
  expect(calls()).toContain("/users?q=zen%20%26%20x");
});

it("an error can be tried again", async () => {
  people = async () => { throw new Error("Brak internetu"); };
  render(<Tools />);
  expect(await screen.findByText("Brak internetu")).toBeTruthy();
  people = async () => ({ users: [anna], more: true });
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  expect(await screen.findByText(/To nie wszyscy/)).toBeTruthy();
});

it("an admin changes a person's settings at once, and the log says what changed (ADR 174)", async () => {
  await openAnna();
  fireEvent.click(screen.getByRole("button", { name: "Ustawienia" }));
  fireEvent.click(await screen.findByRole("switch", { name: "Talerze na sztangę" }));
  await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringMatching(/\/api\/admin\/users\/a\/settings$/), "PATCH", { trainingSettings: { plates: true } }));
  expect(screen.getByText(/bez wiadomości do tej osoby/)).toBeTruthy();
  cleanup();

  const rest = api.getMockImplementation()!;
  api.mockImplementation(async (url: string) =>
    url.endsWith("/log") ? { entries: [{ id: "s", action: "SETTINGS_CHANGED", planName: null, settings: [{ key: "plates", before: null, after: true }], createdAt: "2026-12-20T10:00:00.000Z", adminName: "Mateusz C", subjectName: "Anna Kowalska" }] } : rest(url));
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Dziennik" }));
  fireEvent.click(screen.getByRole("tab", { name: "Administratorzy" }));
  expect(await screen.findByText("Zmienione ustawienia")).toBeTruthy();
  expect(screen.getByText("Talerze na sztangę: włączone")).toBeTruthy();
});

it("the log names a deleted account", async () => {
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Dziennik" }));
  fireEvent.click(screen.getByRole("tab", { name: "Administratorzy" }));
  await waitFor(() => expect(screen.getByText("Usunięty plan: FBW")).toBeTruthy());
  await waitFor(() => expect(screen.getByText("Usunięte konto")).toBeTruthy());
});

it("the journal says who did what and where; filters ask the server, older entries join the list", async () => {
  const entry = (id: string, over: object) => ({ id, action: "set.add", client: "APP", details: { name: "Przysiad", weight: 62.5, repetitions: 8 }, at: "2026-12-29T10:00:00.000Z", userId: "a", userName: "Anna Kowalska", ...over });
  const asked = () => calls().filter((c) => c?.startsWith("/activity")).map((c) => new URLSearchParams(c!.split("?")[1]));
  const rest = api.getMockImplementation()!;
  api.mockImplementation(async (url: string) => {
    if (!url.includes("/activity")) return rest(url);
    if (url.includes("after=")) return { entries: [entry("2", { action: "account.login", client: "PWA", details: null })], next: null };
    return { entries: [entry("1", {})], next: "1" };
  });
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Dziennik" }));
  fireEvent.click(await screen.findByRole("button", { name: /Anna Kowalska/ }));
  expect(screen.getByText("62,5 kg × 8 powt.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Pokaż starsze" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Pokaż starsze" })).toBeNull());
  // Both entries are one visit now, in both clients.
  expect(screen.getByText(/Przez przeglądarkę i aplikację/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Filtruj" }));
  for (const name of ["Treningi", "Aplikacja", "7 dni"]) fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.click(screen.getByRole("button", { name: "Gotowe" }));
  expect(await screen.findByRole("button", { name: "Usuń filtr: Treningi" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Imię, nazwisko lub e-mail"), { target: { value: "Anna Kowalska" } });
  await waitFor(() => expect(Object.fromEntries(asked().at(-1)!)).toMatchObject({ q: "Anna Kowalska", kind: "workout", client: "APP", from: expect.any(String) }));
});

const openAccount = async (person = anna) => {
  people = async () => ({ users: [person], more: false });
  render(<Tools />);
  fireEvent.click(await screen.findByText("Anna Kowalska"));
  fireEvent.click(await screen.findByRole("button", { name: "Konto" }));
};
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("opens the app as the person only after the server wrote it down", async () => {
  await openAccount();
  fireEvent.click(screen.getByRole("button", { name: /^Zobacz jak ta osoba/ }));
  await waitFor(() => expect(view).toHaveBeenCalledWith("a"));
  expect(sent()).toEqual([["POST", "/users/a/view", undefined]]);
});

it("changes the name with the admin's password and shows the new one", async () => {
  await openAccount();
  fireEvent.click(screen.getByRole("button", { name: /^Zmień imię/ }));
  type("Imię", "Ania");
  expect((screen.getByRole("button", { name: "Zapisz" }) as HTMLButtonElement).disabled).toBe(true);
  type("Twoje hasło", "sekret");
  fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
  await screen.findByRole("heading", { name: "Ania Kowalska" });
  expect(sent()).toEqual([["PATCH", "/users/a/account", { firstName: "Ania", lastName: "Kowalska", password: "sekret" }]]);
});

it("blocks an account only after its e-mail and the password, and offers no erasing for 14 days", async () => {
  await openAccount();
  fireEvent.click(screen.getByRole("button", { name: /^Usuń konto/ }));
  type("Twoje hasło", "sekret");
  type(/^Wpisz e-mail/, "ktos@example.com");
  const submit = screen.getByRole("button", { name: "Zablokuj konto" }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  type(/^Wpisz e-mail/, "Anna@example.com");
  fireEvent.click(submit);
  await screen.findByText("Konto zablokowane");
  expect(sent()).toEqual([["POST", "/users/a/deletion", { email: "Anna@example.com", password: "sekret" }]]);
  expect(screen.queryByRole("button", { name: "Usuń na zawsze" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Przywróć konto" }));
  await waitFor(() => expect(screen.queryByText("Konto zablokowane")).toBeNull());
});

it("erases after 14 days and returns to the list", async () => {
  await openAccount({ ...anna, deletionRequestedAt: "2026-12-01T10:00:00.000Z" });
  fireEvent.click(screen.getByRole("button", { name: "Usuń na zawsze" }));
  type(/^Wpisz e-mail/, "anna@example.com");
  type("Twoje hasło", "sekret");
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Usuń na zawsze" }));
  await screen.findByRole("heading", { name: "Osoby" });
  expect(sent()).toEqual([["DELETE", "/users/a", { email: "anna@example.com", password: "sekret" }]]);
});

it("does not offer changes of an admin's account", async () => {
  await openAccount({ ...anna, isAdmin: true });
  expect(screen.getByText(/To konto administratora/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Usuń konto/ })).toBeNull();
});

it("opens a ready plan's editor and changes only shared gyms", async () => {
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Plany" }));
  fireEvent.click(screen.getByRole("button", { name: /^Góra dół/ }));
  expect(opened).toHaveBeenCalledWith(expect.objectContaining({ key: "r" }));
  fireEvent.click(screen.getByRole("button", { name: "+ Nowy gotowy plan" }));
  type("Nazwa planu", "Push pull");
  fireEvent.click(screen.getByRole("button", { name: "Utwórz" }));
  expect(created).toHaveBeenCalledWith("Push pull");
  cleanup();
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Siłownie" }));
  type("Nazwa, ulica lub miasto", "sil");
  expect(screen.queryByText("Siła domowa")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Siła/ }));
  type("Nazwa", "Siła Plus");
  fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
  await waitFor(() => expect(gyms.saveGym).toHaveBeenCalledWith("g", { name: "Siła Plus", street: "", city: "Łódź", latitude: 51.7, longitude: 19.4, website: "" }));
  // A new one is searched for at once, because the list shows only what is searched for.
  type("Nazwa, ulica lub miasto", "");
  expect(screen.getByText(/^Wspólne siłownie: 1\./)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "+ Nowa siłownia" }));
  type("Nazwa", "Siła Nowa");
  type("Ulica i numer", "Długa 5");
  type("Miasto", "Gdańsk");
  type("Strona (opcjonalnie)", "sila.pl");
  // The pin can be corrected before saving, and then the address no longer moves it.
  fireEvent.click(screen.getByRole("button", { name: "Pokaż na mapie" }));
  expect(await screen.findByText("54.35")).toBeTruthy();
  fireEvent.click(screen.getByText("54.35"));
  fireEvent.click(screen.getByRole("button", { name: "Dodaj" }));
  await waitFor(() => expect((screen.getByPlaceholderText("Nazwa, ulica lub miasto") as HTMLInputElement).value).toBe("Siła Nowa"));
  expect(gyms.addGym).toHaveBeenCalledWith({ name: "Siła Nowa", street: "Długa 5", city: "Gdańsk", latitude: 54.4, longitude: 18.6, website: "https://sila.pl", isGlobal: true });
  expect(findAddress).toHaveBeenCalledTimes(2);
});

it("does not keep the old pin when the new address could not be checked (ADR 164)", async () => {
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Siłownie" }));
  type("Nazwa, ulica lub miasto", "sil");
  fireEvent.click(screen.getByRole("button", { name: /^Siła/ }));
  type("Miasto", "Kraków");
  findAddress.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: "Zapisz" }));
  await waitFor(() => expect(gyms.saveGym).toHaveBeenLastCalledWith("g", expect.objectContaining({ city: "Kraków", latitude: null, longitude: null })));
});

const openExercises = async () => {
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Ćwiczenia" }));
  await screen.findByRole("button", { name: "Hack przysiad" });
};

it("lists what people added with the author, and finds by the exercise, the author and a filter (ADR 122)", async () => {
  await openExercises();
  expect(screen.getByText("Autor: Jan Nowak · 12 treningów")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Przysiad" })).toBeNull();
  type("Ćwiczenie lub autor", "nowak");
  expect(screen.getByRole("button", { name: "Hack przysiad" })).toBeTruthy();
  type("Ćwiczenie lub autor", "");
  fireEvent.click(screen.getByRole("button", { name: "Globalne" }));
  expect(screen.getByRole("button", { name: "Przysiad" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Hack przysiad" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Bez zdjęcia" }));
  expect(screen.queryByRole("button", { name: "Przysiad" })).toBeNull();
});

it("edits a person's exercise and adds the start photo", async () => {
  await openExercises();
  fireEvent.click(screen.getByRole("button", { name: "Hack przysiad" }));
  fireEvent.click(screen.getByRole("button", { name: /^Edytuj ćwiczenie/ }));
  type("Nazwa ćwiczenia", "Hack squat");
  fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
  await screen.findByRole("heading", { name: "Hack squat" });
  fireEvent.change(screen.getByLabelText("Plik: pozycja startowa"), { target: { files: [new File(["x"], "a.png")] } });
  expect(await screen.findByAltText("Hack przysiad, pozycja startowa")).toBeTruthy();
  expect(sent()).toEqual([
    ["PATCH", "/exercises/h", expect.objectContaining({ name: "Hack squat" })],
    ["PUT", "/exercises/h/photos/START", { image: "/9j/abc" }],
  ]);
  expect(data.syncNow).toHaveBeenCalled();
});

it("makes an exercise shared only after a question that says what the author keeps", async () => {
  await openExercises();
  fireEvent.click(screen.getByRole("button", { name: "Hack przysiad" }));
  fireEvent.click(screen.getByRole("button", { name: "Zrób ćwiczenie globalnym" }));
  expect(sent()).toEqual([]);
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/Jan Nowak zachowa treningi, rekordy i plany/)).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Zrób globalnym" }));
  await screen.findByText("Globalne · 12 treningów");
  expect(sent()).toEqual([["POST", "/exercises/h/share", undefined]]);
  expect(screen.queryByRole("button", { name: "Zrób ćwiczenie globalnym" })).toBeNull();
});

it("merges a double into the right exercise after a summary, and opens the one that stays (ADR 123)", async () => {
  await openExercises();
  fireEvent.click(screen.getByRole("button", { name: "Hack przysiad" }));
  fireEvent.click(screen.getByRole("button", { name: /^Scal z innym ćwiczeniem/ }));
  fireEvent.click(screen.getByRole("button", { name: "Przysiad" }));
  expect(sent()).toEqual([]);
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/Zostanie „Przysiad”, a „Hack przysiad” zniknie\. Przejdzie na nie: 12 treningów i 2 plany/)).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Scal" }));
  await screen.findByText("Globalne · 102 treningi");
  expect(sent()).toEqual([["POST", "/exercises/h/merge", { intoId: "s" }]]);
  fireEvent.click(screen.getByRole("button", { name: /^Wróć/ }));
  expect(screen.queryByRole("button", { name: "Hack przysiad" })).toBeNull();
});

it("keeps the choice open when the server refuses the merge", async () => {
  await openExercises();
  fireEvent.click(screen.getByRole("button", { name: "Hack przysiad" }));
  fireEvent.click(screen.getByRole("button", { name: /^Scal z innym ćwiczeniem/ }));
  fireEvent.click(screen.getByRole("button", { name: "Przysiad" }));
  api.mockRejectedValueOnce(new Error("Nie udało się"));
  fireEvent.click(screen.getByRole("button", { name: "Scal" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Przysiad" })).toBeTruthy();
});

const bar = () => screen.queryByTestId("admin-bar")?.textContent ?? null;
const withBar = (personId?: string) => render(<Tools personId={personId} />);
const barText = (state = "") => `Narzędzia administratora${state}Wyjdź`;

it("says where the admin is, whether they look or edit, and what is not saved (ADR 132)", async () => {
  withBar();
  expect(bar()).toBe(barText());
  fireEvent.click(screen.getByRole("button", { name: "Ćwiczenia" }));
  fireEvent.click(await screen.findByRole("button", { name: "Hack przysiad" }));
  expect(bar()).toBe(barText("Oglądasz: Hack przysiad"));
  fireEvent.click(screen.getByRole("button", { name: /^Edytuj ćwiczenie/ }));
  expect(bar()).toBe(barText("Edytujesz: Hack przysiadBez zmian"));
  type("Nazwa ćwiczenia", "Hack squat");
  expect(bar()).toContain("Niezapisane zmiany");
  fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
  await waitFor(() => expect(bar()).toBe(barText("Oglądasz: Hack squat")));
  fireEvent.click(screen.getByRole("button", { name: /^Wróć/ }));
  expect(bar()).toBe(barText());
});

it("names the person whose plan is edited, and calls a kept draft not sent", async () => {
  withBar();
  fireEvent.click(await screen.findByText("Anna Kowalska"));
  await screen.findByRole("heading", { name: "FBW" });
  expect(bar()).toBe(barText("Oglądasz: Anna Kowalska"));
  fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
  type("Nazwa planu", "FBW Ania");
  expect(bar()).toBe(barText("Edytujesz: plan FBW, Anna KowalskaNiewysłane zmiany"));
});

it("opens on the person whose view just ended", async () => {
  withBar("a");
  await screen.findByRole("heading", { name: "Anna Kowalska" });
  expect(screen.getByRole("button", { name: "Konto" }).getAttribute("aria-pressed")).toBe("true");
});

it("shares a person's machine under a checked name, renames and removes it (ADR 167)", async () => {
  const gym = { id: "g", name: "Siła", street: null, city: "Łódź" };
  const offered = { id: "m", name: "moja brama", station: "cable", thumb: "small", gym, itemCount: 4 };
  const shared = { id: "s", name: "Hack niebieski", station: "ex:h", thumb: null, brand: null, gym, users: 5 };
  const usual = api.getMockImplementation()!;
  api.mockImplementation(async (url: string, ...rest: unknown[]) => {
    if (url.endsWith("/admin/machines")) return { shared: [shared], offered: [offered] };
    if (url.endsWith("/photo")) return { image: "big" };
    return url.includes("machines/") ? shared : (usual as (...a: unknown[]) => unknown)(url, ...rest);
  });
  render(<Tools />);
  fireEvent.click(screen.getByRole("button", { name: "Siłownie" }));
  fireEvent.click(screen.getByRole("tab", { name: "Maszyny" }));
  await screen.findByTestId("admin-check-m");
  expect(screen.getByText(/Sprawdź, czy na zdjęciu nie ma ludzi/)).toBeTruthy();
  type("Nazwa", " Brama przy oknie ");
  type(/Marka/, "techno");
  fireEvent.click(screen.getByRole("button", { name: "Technogym" }));
  fireEvent.change(screen.getByLabelText("Plik ze zdjęciem"), { target: { files: [new File(["x"], "a.jpg")] } });
  await waitFor(() => expect(screen.getByAltText("Zdjęcie: moja brama").getAttribute("src")).toContain("mine"));
  fireEvent.click(screen.getByRole("button", { name: "Dodaj dla wszystkich" }));
  await waitFor(() => expect(sent()).toEqual([["POST", "/machines/m/share", { name: "Brama przy oknie", brand: "Technogym" }], ["PUT", "/shared-machines/s/photo", { image: "mine", thumb: "mini" }]]));

  type("Maszyna lub siłownia", "hack łódź");
  await waitFor(() => expect(screen.queryByTestId("admin-check-m")).toBeNull());
  expect(screen.getByTestId("admin-machine-s").textContent).toContain("5 osób");
  fireEvent.click(screen.getByTestId("admin-machine-s"));
  fireEvent.click(screen.getByRole("button", { name: "Usuń ze wspólnej listy" }));
  fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
  await waitFor(() => expect(sent().at(-1)).toEqual(["DELETE", "/shared-machines/s", undefined]));
});
