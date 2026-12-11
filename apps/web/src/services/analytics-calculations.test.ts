import { describe, expect, it } from "vitest";
import { aggregateSegmentSeconds } from "./analytics-calculations";

describe("analytics aggregation", () => {
  it("aggregates focus and break durations separately", () => {
    expect(aggregateSegmentSeconds([
      { segment_type: "focus", started_at: "2026-01-01T00:00:00Z", ended_at: "2026-01-01T00:20:00Z" },
      { segment_type: "break", started_at: "2026-01-01T00:20:00Z", ended_at: "2026-01-01T00:25:00Z" }
    ], { start: Date.parse("2026-01-01T00:00:00Z"), end: Date.parse("2026-01-02T00:00:00Z") }, Date.parse("2026-01-01T01:00:00Z"))).toEqual({ focusSeconds: 1200, breakSeconds: 300 });
  });

  it("returns empty totals for an empty dataset", () => {
    expect(aggregateSegmentSeconds([], { start: 0, end: 100 }, 50)).toEqual({ focusSeconds: 0, breakSeconds: 0 });
  });
});
