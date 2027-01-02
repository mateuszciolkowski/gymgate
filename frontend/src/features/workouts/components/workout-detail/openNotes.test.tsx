// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { saveOpenNotes, useOpenNote } from "./openNotes";

const hide = () => {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
};

describe("a note being typed is never lost", () => {
  afterEach(cleanup);
  const open = (value: string) => {
    const write = vi.fn(async () => {});
    const view = renderHook(({ editing, text }) => useOpenNote(editing, text, "stara", write), { initialProps: { editing: true, text: value } });
    return { write, view };
  };

  it("is written once when the workout is finished, trimmed", async () => {
    const { write } = open("Ławka na 4 ");
    await saveOpenNotes();
    await saveOpenNotes();
    expect(write.mock.calls).toEqual([["Ławka na 4"]]);
  });

  it("is written when the page is hidden and when the card goes away", () => {
    const { write, view } = open("a");
    hide();
    view.rerender({ editing: true, text: "ab" });
    view.unmount();
    expect(write.mock.calls).toEqual([["a"], ["ab"]]);
  });

  it("an unchanged or cancelled note is not written", async () => {
    const same = open("stara");
    same.view.unmount();
    expect(same.write).not.toHaveBeenCalled();
    const cancelled = open("nowa");
    cancelled.view.result.current();
    cancelled.view.rerender({ editing: false, text: "stara" });
    await saveOpenNotes();
    expect(cancelled.write).not.toHaveBeenCalled();
  });
});
