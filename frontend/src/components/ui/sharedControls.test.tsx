// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { TextField } from "./TextField";

afterEach(cleanup);

describe("shared controls (#174)", () => {
  it.each(["primary", "secondary", "ghost", "danger"] as const)("Button variant %s handles clicks", (variant) => {
    const onClick = vi.fn();
    render(<Button variant={variant} onClick={onClick}>Anuluj</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("Button variants differ and use the radius tokens", () => {
    const { rerender } = render(<Button variant="primary">A</Button>);
    const primary = screen.getByRole("button").style.color;
    expect(screen.getByRole("button").style.borderRadius).toBe("var(--gg-radius-md)");
    rerender(<Button variant="danger">A</Button>);
    expect(screen.getByRole("button").style.color).not.toBe(primary);
    rerender(<Button size="lg">A</Button>);
    expect(screen.getByRole("button").style.borderRadius).toBe("var(--gg-radius-lg)");
  });

  it("IconButton has an accessible name, the 44px hit area class and fires onClick", () => {
    const onClick = vi.fn();
    render(<IconButton label="Zamknij" onClick={onClick}><svg /></IconButton>);
    const b = screen.getByRole("button", { name: "Zamknij" });
    expect(b.className).toContain("hit-44");
    expect(b.getAttribute("type")).toBe("button");
    fireEvent.click(b);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("TextField passes input props through and marks invalid", () => {
    const onChange = vi.fn();
    render(<TextField placeholder="np. A" value="" onChange={onChange} invalid />);
    const input = screen.getByPlaceholderText("np. A");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(input, { target: { value: "x" } });
    expect(onChange).toHaveBeenCalled();
  });
});
