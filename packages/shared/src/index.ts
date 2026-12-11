export const SESSION_STATUSES = ["active", "paused", "completed"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SEGMENT_TYPES = ["focus", "break"] as const;
export type SegmentType = (typeof SEGMENT_TYPES)[number];

export type FocusRating = 1 | 2 | 3 | 4 | 5;

export interface Session {
  id: string;
  userId: string;
  locationId: string | null;
  status: SessionStatus;
  startedAt: string;
  endedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Segment {
  id: string;
  sessionId: string;
  userId: string;
  subjectId: string | null;
  segmentType: SegmentType;
  topic: string | null;
  startedAt: string;
  endedAt: string | null;
  focusRating: FocusRating | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export function durationMinutes(startedAt: string, endedAt: string): number {
  const milliseconds = Date.parse(endedAt) - Date.parse(startedAt);
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    throw new Error("Invalid duration interval");
  }
  return milliseconds / 60000;
}

export function elapsedSeconds(startedAt: string, endedAtOrNow: string | number): number {
  const started = Date.parse(startedAt);
  const ended = typeof endedAtOrNow === "number" ? endedAtOrNow : Date.parse(endedAtOrNow);
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended < started) {
    throw new Error("Invalid elapsed interval");
  }
  return Math.floor((ended - started) / 1000);
}

export function focusElapsedSeconds(segments: readonly Segment[], now = Date.now()): number {
  return segments.reduce((total, segment) => {
    if (segment.segmentType !== "focus") return total;
    const end = segment.endedAt ?? now;
    const started = Date.parse(segment.startedAt);
    const ended = typeof end === "number" ? end : Date.parse(end);
    // A small client/server clock skew can make a freshly-created segment
    // appear a few milliseconds in the future. Keep the timer at zero until
    // the authoritative start timestamp is reached instead of crashing render.
    if (!Number.isFinite(started) || !Number.isFinite(ended) || ended <= started) return total;
    return total + Math.floor((ended - started) / 1000);
  }, 0);
}

function localDateTimeParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
    ,hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day), hour: Number(values.hour), minute: Number(values.minute), second: Number(values.second) };
}

function localDateParts(date: Date, timeZone: string) {
  const parts = localDateTimeParts(date, timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
}

export type CalendarRange = "day" | "week" | "month";

export function localDateKey(date: Date, timeZone: string): string {
  const parts = localDateParts(date, timeZone);
  return [parts.year, String(parts.month).padStart(2, "0"), String(parts.day).padStart(2, "0")].join("-");
}

export function calendarRangeBounds(timeZone: string, range: CalendarRange, reference = new Date()): { start: number; end: number; startDate: string; endDate: string } {
  const current = localDateParts(reference, timeZone);
  const currentUtcDay = Date.UTC(current.year, current.month - 1, current.day);
  const dayOfWeek = new Date(currentUtcDay).getUTCDay();
  const daysFromMonday = (dayOfWeek + 6) % 7;
  const startUtcDay = range === "week"
    ? currentUtcDay - daysFromMonday * 86400000
    : range === "month"
      ? Date.UTC(current.year, current.month - 1, 1)
      : currentUtcDay;
  const startDateValue = new Date(startUtcDay);
  const endUtcDay = range === "month"
    ? Date.UTC(startDateValue.getUTCFullYear(), startDateValue.getUTCMonth() + 1, 1)
    : startUtcDay + (range === "week" ? 7 : 1) * 86400000;
  const endDateValue = new Date(endUtcDay - 86400000);
  const startDate = startDateValue.toISOString().slice(0, 10);
  const endDate = endDateValue.toISOString().slice(0, 10);
  const endDateParts = new Date(endUtcDay);
  return {
    start: utcForLocalMidnight(startDateValue.getUTCFullYear(), startDateValue.getUTCMonth() + 1, startDateValue.getUTCDate(), timeZone),
    end: utcForLocalMidnight(endDateParts.getUTCFullYear(), endDateParts.getUTCMonth() + 1, endDateParts.getUTCDate(), timeZone),
    startDate,
    endDate
  };
}

export function calendarDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  for (let cursor = new Date(`${startDate}T00:00:00Z`); cursor <= new Date(`${endDate}T00:00:00Z`); cursor = new Date(cursor.getTime() + 86400000)) {
    dates.push(cursor.toISOString().slice(0, 10));
  }
  return dates;
}

export function zonedDateTimeToUtc(value: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Invalid local date-time");
  const requestedLocal = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
  let candidate = requestedLocal;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = localDateTimeParts(new Date(candidate), timeZone);
    const displayedLocal = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    candidate += requestedLocal - displayedLocal;
  }
  return new Date(candidate).toISOString();
}

export function utcToZonedDateTimeInput(value: string, timeZone: string): string {
  const parts = localDateTimeParts(new Date(value), timeZone);
  return String(parts.year).padStart(4, "0") + "-" + String(parts.month).padStart(2, "0") + "-" + String(parts.day).padStart(2, "0") + "T" + String(parts.hour).padStart(2, "0") + ":" + String(parts.minute).padStart(2, "0");
}

function utcForLocalMidnight(year: number, month: number, day: number, timeZone: string): number {
  let candidate = Date.UTC(year, month - 1, day);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = localDateTimeParts(new Date(candidate), timeZone);
    const displayedLocal = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const requestedLocal = Date.UTC(year, month - 1, day);
    candidate += requestedLocal - displayedLocal;
  }
  return candidate;
}

export function localDayBounds(timeZone: string, reference = new Date()): { start: number; end: number } {
  const current = localDateParts(reference, timeZone);
  const start = utcForLocalMidnight(current.year, current.month, current.day, timeZone);
  const next = new Date(Date.UTC(current.year, current.month - 1, current.day + 1));
  const end = utcForLocalMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone);
  return { start, end };
}

export function focusSecondsWithinBounds(
  segments: readonly Pick<Segment, "segmentType" | "startedAt" | "endedAt">[],
  bounds: { start: number; end: number },
  now = Date.now()
): number {
  return segments.reduce((total, segment) => {
    if (segment.segmentType !== "focus") return total;
    const started = Math.max(Date.parse(segment.startedAt), bounds.start);
    const ended = Math.min(segment.endedAt ? Date.parse(segment.endedAt) : now, bounds.end);
    return ended > started ? total + Math.floor((ended - started) / 1000) : total;
  }, 0);
}

