import { calendarRangeBounds, calendarDates, zonedDateTimeToUtc, type CalendarRange } from "@studytrack/shared";

export type CustomAnalyticsRange = { startDate: string; endDate: string };
export type AnalyticsRange = CalendarRange | CustomAnalyticsRange;

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseCustomAnalyticsRange(startDate: string | undefined, endDate: string | undefined): CustomAnalyticsRange | null {
  if (!startDate || !endDate || !isIsoDate(startDate) || !isIsoDate(endDate) || startDate > endDate) return null;
  if (calendarDates(startDate, endDate).length > 366) return null;
  return { startDate, endDate };
}

export function analyticsRangeBounds(timeZone: string, range: AnalyticsRange, reference = new Date()) {
  if (typeof range === "string") return calendarRangeBounds(timeZone, range, reference);
  const nextDate = new Date(`${range.endDate}T00:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  return {
    start: Date.parse(zonedDateTimeToUtc(`${range.startDate}T00:00`, timeZone)),
    end: Date.parse(zonedDateTimeToUtc(`${nextDate.toISOString().slice(0, 10)}T00:00`, timeZone)),
    startDate: range.startDate,
    endDate: range.endDate
  };
}
