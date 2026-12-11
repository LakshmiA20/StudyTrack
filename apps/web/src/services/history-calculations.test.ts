import { describe, expect, it } from "vitest";
import type { Segment } from "@studytrack/shared";
import { historySegmentTotals } from "./history-calculations";

const segment = (segmentType: Segment["segmentType"], startedAt: string, endedAt: string | null): Segment => ({ id: `${segmentType}-${startedAt}`, sessionId: "session", userId: "user", subjectId: segmentType === "focus" ? "subject" : null, segmentType, topic: null, startedAt, endedAt, focusRating: null, notes: null, createdAt: startedAt, updatedAt: startedAt });

describe("history segment timeline totals", () => {
  it("separates focus and break time and ignores open segments", () => {
    expect(historySegmentTotals([
      segment("focus", "2026-01-01T00:00:00Z", "2026-01-01T00:30:00Z"),
      segment("break", "2026-01-01T00:30:00Z", "2026-01-01T00:40:00Z"),
      segment("focus", "2026-01-01T00:40:00Z", null)
    ])).toEqual({ focusMinutes: 30, breakMinutes: 10 });
  });

  it("rejects invalid timeline intervals", () => {
    expect(() => historySegmentTotals([segment("focus", "2026-01-01T01:00:00Z", "2026-01-01T00:00:00Z")])).toThrow("Invalid duration interval");
  });
});
