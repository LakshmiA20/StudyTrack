import { describe, expect, it } from "vitest";
import type { Segment } from "@studytrack/shared";
import { resolveSessionTimerFocusSeconds } from "./use-session-timer";

describe("resolveSessionTimerFocusSeconds", () => {
  it("returns zero before the browser clock is initialized to keep SSR and hydration stable", () => {
    expect(resolveSessionTimerFocusSeconds([], null)).toBe(0);
  });

  it("calculates elapsed focus after the browser clock is initialized", () => {
    const segment = {
      id: "segment-1",
      sessionId: "session-1",
      userId: "user-1",
      subjectId: "subject-1",
      segmentType: "focus",
      topic: null,
      startedAt: "2026-12-15T00:00:00.000Z",
      endedAt: null,
      focusRating: null,
      notes: null,
      createdAt: "2026-12-15T00:00:00.000Z",
      updatedAt: "2026-12-15T00:00:00.000Z"
    } satisfies Segment;

    expect(resolveSessionTimerFocusSeconds(
      [segment],
      Date.parse("2026-12-15T00:00:30.000Z")
    )).toBe(30);
  });
});
