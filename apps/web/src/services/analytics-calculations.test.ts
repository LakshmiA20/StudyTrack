import { describe, expect, it } from "vitest";
import { aggregateRatingTrend, aggregateSegmentSeconds } from "./analytics-calculations";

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

  it("aggregates rating averages by profile-local date", () => {
    expect(aggregateRatingTrend([
      { segment_type: "focus", started_at: "2026-01-01T18:45:00Z", focus_rating: 4 },
      { segment_type: "focus", started_at: "2026-01-01T19:30:00Z", focus_rating: 2 },
      { segment_type: "break", started_at: "2026-01-01T20:00:00Z", focus_rating: null }
    ], ["2026-01-01", "2026-01-02"], "Asia/Kolkata")).toEqual([
      { date: "2026-01-01", count: 0, average: null },
      { date: "2026-01-02", count: 2, average: 3 }
    ]);
  });
});
