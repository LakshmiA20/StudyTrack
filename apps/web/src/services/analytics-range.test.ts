import { describe, expect, it } from "vitest";
import { analyticsRangeBounds, parseCustomAnalyticsRange } from "./analytics-range";

describe("custom analytics ranges", () => {
  it("converts local calendar boundaries using the profile timezone", () => {
    const bounds = analyticsRangeBounds("Asia/Kolkata", { startDate: "2026-01-01", endDate: "2026-01-01" });
    expect(new Date(bounds.start).toISOString()).toBe("2025-12-31T18:30:00.000Z");
    expect(new Date(bounds.end).toISOString()).toBe("2026-01-01T18:30:00.000Z");
  });

  it("rejects incomplete, reversed, invalid, and oversized ranges", () => {
    expect(parseCustomAnalyticsRange("2026-01-02", "2026-01-01")).toBeNull();
    expect(parseCustomAnalyticsRange("2026-02-30", "2026-03-01")).toBeNull();
    expect(parseCustomAnalyticsRange("2025-01-01", "2026-01-02")).toBeNull();
    expect(parseCustomAnalyticsRange("2026-01-01", "2026-01-31")).toEqual({ startDate: "2026-01-01", endDate: "2026-01-31" });
  });
});
