// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LiftedFact } from "./LiftedFact";

const fact = { kg: 200, thing: "washer", period: "Ostatnie 7 dni", text: "Udało się podnieść tyle, ile ważą 2 pralki" } as const;

describe("LiftedFact (ADR 120)", () => {
  afterEach(cleanup);

  it("one sentence; a tap shows the kilograms against the same thing", () => {
    render(<LiftedFact fact={fact} unit="kg" />);
    const card = screen.getByTestId("lifted-fact");
    expect(card.textContent).toBe("Ostatnie 7 dni200\u00a0kgUdało się podnieść tyle, ile ważą 2 pralki");
    fireEvent.click(card);
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Ostatnie 7 dni")).toBeTruthy();
    expect(dialog.getByText("200 kg")).toBeTruthy();
  });
});
