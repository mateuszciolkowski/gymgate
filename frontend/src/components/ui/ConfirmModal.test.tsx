// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ConfirmModal } from "./ConfirmModal";

describe("ConfirmModal", () => {
  it("is closed without a message; the buttons report the answer", () => {
    const [yes, no] = [vi.fn(), vi.fn()];
    const modal = (message: string | null) => <ConfirmModal title="Usunąć?" message={message} confirmLabel="Usuń" onConfirm={yes} onClose={no} />;
    const { rerender } = render(modal(null));
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(modal("Na pewno?"));
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect([yes.mock.calls.length, no.mock.calls.length]).toEqual([0, 1]);
    fireEvent.click(screen.getByRole("button", { name: "Usuń" }));
    expect(yes).toHaveBeenCalledOnce();
  });
});
