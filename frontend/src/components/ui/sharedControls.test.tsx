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

  it("Button variants differ and take the theme's button tokens (ADR 032)", () => {
    const { rerender } = render(<Button variant="primary">A</Button>);
    const b = () => screen.getByRole("button");
    const primary = b().style.color;
    expect(b().className).toContain("gg-btn gg-btn-md");
    expect(b().style.boxShadow).toBe("var(--gg-btn-shadow)");
    expect(b().style.border).toContain("var(--gg-btn-border-width)");
    rerender(<Button variant="danger">A</Button>);
    expect(b().style.color).not.toBe(primary);
    rerender(<Button size="lg">A</Button>);
    expect(b().className).toContain("gg-btn-lg");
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
