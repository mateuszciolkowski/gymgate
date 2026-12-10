// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MenuScreen } from "./MenuScreen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { firstName: "Jan", lastName: "Kowalski", email: "jan@x.pl" }, logout: vi.fn() }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ resetLocalCache: vi.fn() }), CacheResetRefusedError: class extends Error {} }));

describe("MenuScreen suggestions switch (#138)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  const renderMenu = () => render(<MenuScreen theme={"dark" as never} setTheme={vi.fn()} onOpenAccount={vi.fn()} />);

  it("is off by default and hides the settings row", () => {
    renderMenu();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Ustawienia sugestii")).toBeNull();
  });

  it("switching on shows the settings row and persists", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByText("Ustawienia sugestii")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("progression") as string).enabled).toBe(true);
  });
});
