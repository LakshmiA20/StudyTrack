import { localDateKey } from "@studytrack/shared";

export type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  dueAt: string;
  subjectId: string | null;
  type: "assignment";
  status: "pending" | "in_progress" | "completed";
  priority: "low" | "medium" | "high";
};

export function eventDate(event: CalendarEvent, timeZone: string): string {
  return localDateKey(new Date(event.dueAt), timeZone);
}

export function monthDays(cursor: Date): string[] {
  const first = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const start = new Date(first.getTime() - offset * 86400000);
  const last = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0));
  const count = Math.ceil((offset + last.getUTCDate()) / 7) * 7;
  return Array.from({ length: count }, (_, index) => new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10));
}

export function shiftMonth(cursor: Date, amount: number): Date {
  return new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + amount, 1));
}

export function shiftDay(date: string, amount: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  return new Date(value.getTime() + amount * 86400000).toISOString().slice(0, 10);
}
