import { describe, expect, it } from "vitest";
import fixture from "../../../../shared/parity/coachChanges.json";
import { noticeText } from "./noticeText";
import type { CoachNotice } from "./coachApi";

describe("noticeText (shared/parity/coachChanges.json)", () => {
  it.each(fixture.noticeText.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    expect(noticeText(c.notice as unknown as CoachNotice)).toEqual(c.expected);
  });
});
