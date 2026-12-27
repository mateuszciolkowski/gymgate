// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { firstName: "Jan", lastName: "Kowalski", email: "j@k.pl" }, logout: vi.fn() }),
}));
vi.mock("@/features/feedback", () => ({ FeedbackModal: () => null }));
vi.mock("@/utils/account", () => ({ apiRequest: vi.fn(async () => ({ coach: null, isCoach: false, notices: [] })) }));

import { SideNavigation } from "./SideNavigation";

const show = (synced: boolean) =>
  render(<SideNavigation onRunTour={vi.fn()} activeTab="home" onNavigate={() => {}} onTrain={() => {}} status={<span>stan</span>} synced={synced} />);

describe("SideNavigation", () => {
  afterEach(cleanup);

  it("shows the logo and an icon on the feedback button", () => {
    show(true);
    expect(screen.getByTestId("brand-mark")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Samouczek" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Zgłoś uwagę" }).querySelector("svg")).toBeTruthy();
  });

  it("shows the sync state only when there is something to say", () => {
    show(true);
    expect(screen.queryByText("stan")).toBeNull();
    cleanup();
    show(false);
    expect(screen.getByText("stan")).toBeTruthy();
  });
});
