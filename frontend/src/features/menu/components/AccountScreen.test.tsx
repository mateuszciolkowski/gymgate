// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const user = { id: "u", email: "iga@example.com", firstName: "Iga", lastName: "Nowa", phone: "" };
const deleteAccount = vi.fn(async () => {});
const accountRequest = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user, refreshUser: async () => {}, changePassword: async () => {}, deleteAccount }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ isOnline: true }) }));
vi.mock("@/utils/account", () => ({ accountRequest, downloadAccountExport: vi.fn(async () => {}) }));
import { AccountScreen } from "./AccountScreen";

afterEach(cleanup);

it("is a list: no form until its row is tapped, one at a time", async () => {
  const { container } = render(<AccountScreen onBack={vi.fn()} />);
  expect(container.querySelector("input")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Profil/ }));
  fireEvent.change(screen.getByLabelText("Imię"), { target: { value: "Ola" } });
  expect(screen.queryByLabelText("Nowe hasło")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Zapisz profil" }));
  await waitFor(() => expect(accountRequest).toHaveBeenCalledWith("/me", "PATCH", { firstName: "Ola", lastName: "Nowa", phone: "" }));
  expect(await screen.findByText("Zapisano zmiany.")).toBeTruthy();
});

it("removing the account still needs the password and a second answer", async () => {
  render(<AccountScreen onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: /^Usuń konto/ }));
  fireEvent.change(screen.getByLabelText("Hasło"), { target: { value: "haslo" } });
  fireEvent.submit(screen.getByLabelText("Hasło").closest("form")!);
  expect(deleteAccount).not.toHaveBeenCalled();
  expect(screen.getByText("Usunąć konto?")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Usuń konto" }).at(-1)!);
  await waitFor(() => expect(deleteAccount).toHaveBeenCalledWith("haslo"));
});
