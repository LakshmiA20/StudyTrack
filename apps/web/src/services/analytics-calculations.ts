import { focusSecondsWithinBounds } from "@studytrack/shared";

export type AnalyticsSegment = { segment_type: "focus" | "break"; started_at: string; ended_at: string | null };

export function aggregateSegmentSeconds(segments: readonly AnalyticsSegment[], bounds: { start: number; end: number }, now: number) {
  return segments.reduce((result, segment) => {
    const seconds = segment.segment_type === "focus"
      ? focusSecondsWithinBounds([{ segmentType: segment.segment_type, startedAt: segment.started_at, endedAt: segment.ended_at }], bounds, now)
      : Math.max(0, Math.floor((Math.min(segment.ended_at ? Date.parse(segment.ended_at) : now, bounds.end) - Math.max(Date.parse(segment.started_at), bounds.start)) / 1000));
    if (segment.segment_type === "focus") result.focusSeconds += seconds;
    else result.breakSeconds += seconds;
    return result;
  }, { focusSeconds: 0, breakSeconds: 0 });
}
