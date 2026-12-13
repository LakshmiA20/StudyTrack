import { calendarRangeBounds, type Segment, type Session } from "@studytrack/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { historySegmentTotals } from "./history-calculations";

export type HistoryFilter = { startDate?: string; endDate?: string; subjectId?: string; locationId?: string; search?: string; status?: Session["status"]; page?: number; pageSize?: number; timeZone?: string };
export type HistoryItem = { session: Session; segments: Segment[]; focusMinutes: number; breakMinutes: number; locationName: string | null };
export type HistoryPage = { items: HistoryItem[]; page: number; pageSize: number; total: number };

type SessionRow = { id: string; user_id: string; location_id: string | null; status: Session["status"]; started_at: string; ended_at: string | null; notes: string | null; created_at: string; updated_at: string; };
type SegmentRow = { id: string; session_id: string; user_id: string; subject_id: string | null; segment_type: Segment["segmentType"]; topic: string | null; started_at: string; ended_at: string | null; focus_rating: Segment["focusRating"]; notes: string | null; created_at: string; updated_at: string; };

function mapSession(row: SessionRow): Session { return { id: row.id, userId: row.user_id, locationId: row.location_id, status: row.status, startedAt: row.started_at, endedAt: row.ended_at, notes: row.notes, createdAt: row.created_at, updatedAt: row.updated_at }; }
function mapSegment(row: SegmentRow): Segment { return { id: row.id, sessionId: row.session_id, userId: row.user_id, subjectId: row.subject_id, segmentType: row.segment_type, topic: row.topic, startedAt: row.started_at, endedAt: row.ended_at, focusRating: row.focus_rating, notes: row.notes, createdAt: row.created_at, updatedAt: row.updated_at }; }

export async function listHistory(client: SupabaseClient, filter: HistoryFilter = {}): Promise<HistoryPage> {
  const page = Math.max(1, filter.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, filter.pageSize ?? 20));
  let segmentSessionIds: string[] | null = null;
  if (filter.subjectId || filter.search?.trim()) {
    const search = filter.search?.trim();
    const pattern = search ? `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%` : null;
    const [subjectResult, topicResult, notesResult] = await Promise.all([
      filter.subjectId ? client.from("study_segments").select("session_id").eq("subject_id", filter.subjectId) : Promise.resolve(null),
      pattern ? client.from("study_segments").select("session_id").ilike("topic", pattern) : Promise.resolve(null),
      pattern ? client.from("study_segments").select("session_id").ilike("notes", pattern) : Promise.resolve(null)
    ]);
    const failed = [subjectResult, topicResult, notesResult].find((result) => result?.error);
    if (failed?.error) throw failed.error;
    const subjectIds = subjectResult ? new Set((subjectResult.data ?? []).map((row) => (row as { session_id: string }).session_id)) : null;
    const searchIds = pattern ? new Set([...(topicResult?.data ?? []), ...(notesResult?.data ?? [])].map((row) => (row as { session_id: string }).session_id)) : null;
    segmentSessionIds = [...(subjectIds && searchIds ? [...subjectIds].filter((id) => searchIds.has(id)) : subjectIds ?? searchIds ?? [])];
    if (!segmentSessionIds.length) return { items: [], page, pageSize, total: 0 };
  }
  let query = client.from("study_sessions").select("id, user_id, location_id, status, started_at, ended_at, notes, created_at, updated_at", { count: "exact" }).order("started_at", { ascending: false });
  if (filter.startDate) query = query.gte("started_at", new Date(calendarRangeBounds(filter.timeZone ?? "Asia/Kolkata", "day", new Date(`${filter.startDate}T12:00:00Z`)).start).toISOString());
  if (filter.endDate) query = query.lt("started_at", new Date(calendarRangeBounds(filter.timeZone ?? "Asia/Kolkata", "day", new Date(`${filter.endDate}T12:00:00Z`)).end).toISOString());
  if (filter.status) query = query.eq("status", filter.status);
  if (filter.locationId) query = query.eq("location_id", filter.locationId);
  if (segmentSessionIds) query = query.in("id", segmentSessionIds);
  const { data: sessionData, error: sessionError, count } = await query.range((page - 1) * pageSize, page * pageSize - 1);
  if (sessionError) throw sessionError;
  const sessionRows = (sessionData ?? []) as unknown as SessionRow[];
  const ids = sessionRows.map((row) => row.id);
  if (!ids.length) return { items: [], page, pageSize, total: count ?? 0 };
  const [{ data: segmentData, error: segmentError }, { data: locationData, error: locationError }] = await Promise.all([
    client.from("study_segments").select("id, session_id, user_id, subject_id, segment_type, topic, started_at, ended_at, focus_rating, notes, created_at, updated_at").in("session_id", ids).order("started_at", { ascending: true }),
    client.from("locations").select("id, name")
  ]);
  if (segmentError) throw segmentError;
  if (locationError) throw locationError;
  const locations = new Map((locationData ?? []).map((row) => [row.id as string, row.name as string]));
  const segmentsBySession = new Map<string, Segment[]>();
  for (const row of (segmentData ?? []) as unknown as SegmentRow[]) {
    const segment = mapSegment(row);
    segmentsBySession.set(segment.sessionId, [...(segmentsBySession.get(segment.sessionId) ?? []), segment]);
  }
  return {
    items: sessionRows.map((row) => {
      const session = mapSession(row);
      const segments = segmentsBySession.get(session.id) ?? [];
      const totals = historySegmentTotals(segments);
      return { session, segments, focusMinutes: totals.focusMinutes, breakMinutes: totals.breakMinutes, locationName: session.locationId ? locations.get(session.locationId) ?? null : null };
    }),
    page,
    pageSize,
    total: count ?? 0
  };
}
