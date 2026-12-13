import { calendarDates, calendarRangeBounds, focusSecondsWithinBounds, localDateKey } from "@studytrack/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subject } from "./subject.service";
import { aggregateRatingTrend, aggregateSegmentSeconds } from "./analytics-calculations";
import { analyticsRangeBounds, type AnalyticsRange } from "./analytics-range";

export type AnalyticsPoint = { date: string; focusMinutes: number; breakMinutes: number; sessionCount: number };
export type AnalyticsResponse = {
  range: { startDate: string; endDate: string; timezone: string };
  totals: { focusMinutes: number; breakMinutes: number; sessionCount: number; averageFocusBlockMinutes: number | null; averageSessionDurationMinutes: number | null };
  goal: { goalMinutes: number; focusedMinutes: number; progressRatio: number; includesLiveFocus: boolean };
  bySubject: { subjectId: string; subjectName: string; focusMinutes: number }[];
  byLocation: { locationId: string | null; locationName: string | null; focusMinutes: number }[];
  ratings: { distribution: { rating: number; count: number }[]; average: number | null; trend: { date: string; count: number; average: number | null }[] };
  daily: AnalyticsPoint[];
};

type SegmentRow = { session_id: string; subject_id: string | null; segment_type: "focus" | "break"; started_at: string; ended_at: string | null; focus_rating: number | null };
type SessionRow = { id: string; location_id: string | null; status: "active" | "paused" | "completed"; started_at: string; ended_at: string | null };
type LocationRow = { id: string; name: string };

function minutes(seconds: number): number { return Math.round((seconds / 60) * 10) / 10; }
function intervalSeconds(segment: SegmentRow, start: number, end: number, now: number): number {
  if (segment.segment_type === "focus") return focusSecondsWithinBounds([{ segmentType: "focus", startedAt: segment.started_at, endedAt: segment.ended_at }], { start, end }, now);
  return Math.max(0, Math.floor((Math.min(segment.ended_at ? Date.parse(segment.ended_at) : now, end) - Math.max(Date.parse(segment.started_at), start)) / 1000));
}

export async function getAnalytics(client: SupabaseClient, timeZone: string, dailyGoalMinutes: number, range: AnalyticsRange, reference = new Date()): Promise<AnalyticsResponse> {
  const bounds = analyticsRangeBounds(timeZone, range, reference);
  const startIso = new Date(bounds.start).toISOString();
  const endIso = new Date(bounds.end).toISOString();
  const [{ data: segmentData, error: segmentError }, { data: sessionData, error: sessionError }, { data: subjectData, error: subjectError }, { data: locationData, error: locationError }] = await Promise.all([
    client.from("study_segments").select("session_id, subject_id, segment_type, started_at, ended_at, focus_rating").lt("started_at", endIso),
    client.from("study_sessions").select("id, location_id, status, started_at, ended_at").gte("started_at", startIso).lt("started_at", endIso),
    client.from("subjects").select("id, name"),
    client.from("locations").select("id, name")
  ]);
  if (segmentError) throw segmentError;
  if (sessionError) throw sessionError;
  if (subjectError) throw subjectError;
  if (locationError) throw locationError;

  const segments = ((segmentData ?? []) as unknown as SegmentRow[]).filter((segment) => !segment.ended_at || Date.parse(segment.ended_at) >= bounds.start);
  const sessions = (sessionData ?? []) as unknown as SessionRow[];
  const subjects = new Map(((subjectData ?? []) as unknown as Subject[]).map((subject) => [subject.id, subject.name]));
  const locations = new Map(((locationData ?? []) as unknown as LocationRow[]).map((location) => [location.id, location.name]));
  const now = reference.getTime();
  const closedFocus = segments.filter((segment) => segment.segment_type === "focus" && segment.ended_at);
  const aggregate = aggregateSegmentSeconds(segments, { start: bounds.start, end: bounds.end }, now);
  const focusSeconds = aggregate.focusSeconds - segments.filter((segment) => segment.segment_type === "focus" && !segment.ended_at).reduce((sum, segment) => sum + intervalSeconds(segment, bounds.start, bounds.end, now), 0);
  const breakSeconds = aggregate.breakSeconds;
  const liveFocusSeconds = segments.filter((segment) => segment.segment_type === "focus" && !segment.ended_at).reduce((sum, segment) => sum + intervalSeconds(segment, bounds.start, bounds.end, now), 0);
  const subjectTotals = new Map<string, number>();
  const locationTotals = new Map<string | null, number>();
  for (const segment of segments.filter((item) => item.segment_type === "focus")) {
    const seconds = intervalSeconds(segment, bounds.start, bounds.end, now);
    if (!seconds) continue;
    subjectTotals.set(segment.subject_id ?? "unknown", (subjectTotals.get(segment.subject_id ?? "unknown") ?? 0) + seconds);
    const session = sessions.find((item) => item.id === segment.session_id);
    const locationId = session?.location_id ?? null;
    locationTotals.set(locationId, (locationTotals.get(locationId) ?? 0) + seconds);
  }
  const daily = calendarDates(bounds.startDate, bounds.endDate).map((date) => {
    const dayBounds = calendarRangeBounds(timeZone, "day", new Date(`${date}T12:00:00Z`));
    const daySegments = segments;
    return {
      date,
      focusMinutes: minutes(daySegments.filter((segment) => segment.segment_type === "focus" && segment.ended_at).reduce((sum, segment) => sum + intervalSeconds(segment, dayBounds.start, dayBounds.end, now), 0)),
      breakMinutes: minutes(daySegments.filter((segment) => segment.segment_type === "break" && segment.ended_at).reduce((sum, segment) => sum + intervalSeconds(segment, dayBounds.start, dayBounds.end, now), 0)),
      sessionCount: sessions.filter((session) => localDateKey(new Date(session.started_at), timeZone) === date).length
    };
  });
  const ratings = closedFocus.filter((segment) => segment.focus_rating !== null).map((segment) => segment.focus_rating as number);
  const distribution = [1, 2, 3, 4, 5].map((rating) => ({ rating, count: ratings.filter((value) => value === rating).length }));
  const isSingleLocalDay = bounds.startDate === bounds.endDate;
  const goalFocusSeconds = focusSeconds + (isSingleLocalDay ? liveFocusSeconds : 0);
  return {
    range: { startDate: bounds.startDate, endDate: bounds.endDate, timezone: timeZone },
    totals: { focusMinutes: minutes(focusSeconds), breakMinutes: minutes(breakSeconds), sessionCount: sessions.length, averageFocusBlockMinutes: closedFocus.length ? minutes(focusSeconds / closedFocus.length) : null, averageSessionDurationMinutes: sessions.filter((session) => session.ended_at).length ? minutes(sessions.filter((session) => session.ended_at).reduce((sum, session) => sum + (Date.parse(session.ended_at as string) - Date.parse(session.started_at)) / 1000, 0) / sessions.filter((session) => session.ended_at).length) : null },
    goal: { goalMinutes: dailyGoalMinutes, focusedMinutes: minutes(goalFocusSeconds), progressRatio: isSingleLocalDay && dailyGoalMinutes ? Math.min(1, goalFocusSeconds / 60 / dailyGoalMinutes) : 0, includesLiveFocus: isSingleLocalDay && liveFocusSeconds > 0 },
    bySubject: [...subjectTotals.entries()].map(([subjectId, seconds]) => ({ subjectId, subjectName: subjects.get(subjectId) ?? "Unknown subject", focusMinutes: minutes(seconds) })).sort((a, b) => b.focusMinutes - a.focusMinutes),
    byLocation: [...locationTotals.entries()].map(([locationId, seconds]) => ({ locationId, locationName: locationId ? locations.get(locationId) ?? null : null, focusMinutes: minutes(seconds) })).sort((a, b) => b.focusMinutes - a.focusMinutes),
    ratings: { distribution, average: ratings.length ? Math.round((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) * 10) / 10 : null, trend: aggregateRatingTrend(closedFocus, calendarDates(bounds.startDate, bounds.endDate), timeZone) },
    daily
  };
}
