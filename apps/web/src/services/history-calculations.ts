import { durationMinutes, type Segment } from "@studytrack/shared";

export function historySegmentTotals(segments: readonly Segment[]) {
  return segments.reduce((totals, segment) => {
    if (!segment.endedAt) return totals;
    const minutes = durationMinutes(segment.startedAt, segment.endedAt);
    if (segment.segmentType === "focus") totals.focusMinutes += minutes;
    else totals.breakMinutes += minutes;
    return totals;
  }, { focusMinutes: 0, breakMinutes: 0 });
}
