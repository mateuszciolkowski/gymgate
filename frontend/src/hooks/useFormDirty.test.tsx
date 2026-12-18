// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useFormDirty } from "./useFormDirty";
import { useLeaveGuard } from "./useLeaveGuard";
import { AddExerciseScreen } from "@/features/exercises/components/AddExerciseScreen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { isAdmin: false } }) }));

afterEach(cleanup);

function Form({ onSaved }: { onSaved?: () => void }) {
  const [name, setName] = useState("Push");
  const { isDirty, markSaved } = useFormDirty({ name: "Push" }, { name });
  return (
    <>
      <input aria-label="nazwa" value={name} onChange={(e) => setName(e.target.value)} />
      <button disabled={!isDirty} onClick={() => { markSaved(); onSaved?.(); }}>Zapisz</button>
    </>
  );
}

function Host({ leave }: { leave: () => void }) {
  const { requestLeave, dialog } = useLeaveGuard();
  return (
    <>
      <Form />
      <button onClick={() => requestLeave(leave)}>Inna zakładka</button>
      {dialog}
    </>
  );
}

describe("useFormDirty (#330)", () => {
  it("is clean at the start, dirty after a change, clean again when changed back", () => {
    render(<Form />);
    const save = screen.getByText("Zapisz") as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("nazwa"), { target: { value: "Pull" } });
    expect(save.disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("nazwa"), { target: { value: " Push " } });
    expect(save.disabled).toBe(true);
  });

  it("asks the browser before the tab is closed only while dirty", () => {
    render(<Form />);
    const closing = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(closing()).toBe(false);
    fireEvent.change(screen.getByLabelText("nazwa"), { target: { value: "Pull" } });
    expect(closing()).toBe(true);
  });

  it("leaves at once without changes, asks with changes and honours Zostań and Wyjdź", () => {
    const leave = vi.fn();
    render(<Host leave={leave} />);
    fireEvent.click(screen.getByText("Inna zakładka"));
    expect(leave).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText("nazwa"), { target: { value: "Pull" } });
    fireEvent.click(screen.getByText("Inna zakładka"));
    expect(leave).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Niezapisane zmiany")).toBeTruthy();
    fireEvent.click(screen.getByText("Zostań"));
    expect(leave).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Niezapisane zmiany")).toBeNull();

    fireEvent.click(screen.getByText("Inna zakładka"));
    fireEvent.click(screen.getByText("Wyjdź"));
    expect(leave).toHaveBeenCalledTimes(2);
  });

  it("does not ask after a save", () => {
    const leave = vi.fn();
    render(<Host leave={leave} />);
    fireEvent.change(screen.getByLabelText("nazwa"), { target: { value: "Pull" } });
    fireEvent.click(screen.getByText("Zapisz"));
    fireEvent.click(screen.getByText("Inna zakładka"));
    expect(leave).toHaveBeenCalledTimes(1);
  });
});

describe("AddExerciseScreen unsaved input (#330)", () => {
  it("keeps Dodaj ćwiczenie disabled until the form is filled", () => {
    render(<AddExerciseScreen onBack={vi.fn()} onAddExercise={vi.fn()} />);
    const add = screen.getByText("Dodaj ćwiczenie").closest("button") as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("np. Wyciskanie sztangi"), { target: { value: "Martwy ciąg" } });
    expect(add.disabled).toBe(false);
  });
});
