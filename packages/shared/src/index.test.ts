import { describe, expect, it } from "vitest";
import { calendarDates, calendarRangeBounds, durationMinutes, elapsedSeconds, focusElapsedSeconds, focusSecondsWithinBounds, localDayBounds, utcToZonedDateTimeInput, zonedDateTimeToUtc } from "./index";

describe("durationMinutes", () => {
  it("calculates elapsed wall-clock minutes", () => {
    expect(durationMinutes("2026-01-01T00:00:00.000Z", "2026-01-01T01:30:00.000Z")).toBe(90);
  });

  it("handles intervals across UTC midnight", () => {
    expect(durationMinutes("2026-01-01T23:30:00.000Z", "2026-01-02T00:15:00.000Z")).toBe(45);
  });

  it("rejects reversed intervals", () => {
    expect(() => durationMinutes("2026-01-02T00:00:00.000Z", "2026-01-01T00:00:00.000Z")).toThrow("Invalid duration interval");
  });
});

describe("timer calculations", () => {
  it("derives active focus time from timestamps", () => {
    expect(elapsedSeconds("2026-01-01T00:00:00.000Z", "2026-01-01T00:01:12.000Z")).toBe(72);
  });

  it("does not count an open break as focus time", () => {
    expect(focusElapsedSeconds([
      {
        id: "focus", sessionId: "session", userId: "user", subjectId: "subject",
        segmentType: "focus", topic: null, startedAt: "2026-01-01T00:00:00.000Z",
        endedAt: "2026-01-01T00:10:00.000Z", focusRating: 4, notes: null,
        createdAt: "", updatedAt: ""
      },
      {
        id: "break", sessionId: "session", userId: "user", subjectId: null,
        segmentType: "break", topic: null, startedAt: "2026-01-01T00:10:00.000Z",
        endedAt: null, focusRating: null, notes: null, createdAt: "", updatedAt: ""
      }
    ], Date.parse("2026-01-01T00:20:00.000Z"))).toBe(600);
  });

  it("does not crash or count a focus segment whose timestamp is slightly ahead of the client clock", () => {
    expect(focusElapsedSeconds([{
      id: "future", sessionId: "session", userId: "user", subjectId: "subject",
      segmentType: "focus", topic: null, startedAt: "2026-01-01T00:00:01.000Z",
      endedAt: null, focusRating: null, notes: null, createdAt: "", updatedAt: ""
    }], Date.parse("2026-01-01T00:00:00.000Z"))).toBe(0);
  });

  it("rehydrates a paused session from closed focus timestamps", () => {
    expect(focusElapsedSeconds([
      {
        id: "focus", sessionId: "session", userId: "user", subjectId: "subject",
        segmentType: "focus", topic: "chapter", startedAt: "2026-01-01T00:00:00.000Z",
        endedAt: "2026-01-01T00:12:00.000Z", focusRating: 5, notes: null,
        createdAt: "", updatedAt: ""
      },
      {
        id: "break", sessionId: "session", userId: "user", subjectId: null,
        segmentType: "break", topic: null, startedAt: "2026-01-01T00:12:00.000Z",
        endedAt: null, focusRating: null, notes: null, createdAt: "", updatedAt: ""
      }
    ], Date.parse("2026-01-01T00:30:00.000Z"))).toBe(720);
  });

  it("splits a closed focus segment at a local day boundary", () => {
    const bounds = localDayBounds("Asia/Kolkata", new Date("2026-01-01T20:00:00.000Z"));
    expect(focusSecondsWithinBounds([
      { segmentType: "focus", startedAt: "2026-01-01T17:30:00.000Z", endedAt: "2026-01-01T19:30:00.000Z" }
    ], bounds)).toBe(3600);
  });

  it("includes an active focus segment only inside the requested local day", () => {
    const bounds = localDayBounds("Asia/Kolkata", new Date("2026-01-01T10:00:00.000Z"));
    expect(focusSecondsWithinBounds([
      { segmentType: "focus", startedAt: "2026-01-01T03:00:00.000Z", endedAt: null }
    ], bounds, Date.parse("2026-01-01T06:00:00.000Z"))).toBe(10800);
  });

  it("builds Monday-based week and month boundaries in a profile timezone", () => {
    const week = calendarRangeBounds("Asia/Kolkata", "week", new Date("2026-01-07T08:00:00.000Z"));
    expect(week.startDate).toBe("2026-01-05");
    expect(week.endDate).toBe("2026-01-11");
    expect(calendarDates("2026-01-05", "2026-01-07")).toEqual(["2026-01-05", "2026-01-06", "2026-01-07"]);
  });

  it("round-trips planner due times in the profile timezone", () => {
    const utc = zonedDateTimeToUtc("2026-01-15T18:30", "Asia/Kolkata");
    expect(utc).toBe("2026-01-15T13:00:00.000Z");
    expect(utcToZonedDateTimeInput(utc, "Asia/Kolkata")).toBe("2026-01-15T18:30");
  });
});

