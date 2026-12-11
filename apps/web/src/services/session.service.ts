import type { Segment, Session } from "@studytrack/shared";
import {
  deleteSessionSchema,
  endSessionSchema,
  pauseSessionSchema,
  resumeSessionSchema,
  startSessionSchema,
  type DeleteSessionInput,
  type EndSessionInput,
  type PauseSessionInput,
  type ResumeSessionInput,
  type StartSessionInput
} from "@studytrack/validation";
import type { SupabaseClient } from "@supabase/supabase-js";

export type LifecycleOperation = "start" | "pause" | "resume" | "end" | "delete";

export type LifecycleResult = {
  operation: LifecycleOperation;
  idempotencyKey: string;
  replayed: boolean;
  session: Session;
  affectedSegments: Segment[];
};

type SessionRow = {
  id: string;
  user_id: string;
  location_id: string | null;
  status: Session["status"];
  started_at: string;
  ended_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type SegmentRow = {
  id: string;
  session_id: string;
  user_id: string;
  subject_id: string | null;
  segment_type: Segment["segmentType"];
  topic: string | null;
  started_at: string;
  ended_at: string | null;
  focus_rating: Segment["focusRating"];
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type OpenSessionRow = SessionRow & { study_segments: SegmentRow[] };

function mapSession(row: SessionRow): Session {
  return {
    id: row.id,
    userId: row.user_id,
    locationId: row.location_id,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapSegment(row: SegmentRow): Segment {
  return {
    id: row.id,
    sessionId: row.session_id,
    userId: row.user_id,
    subjectId: row.subject_id,
    segmentType: row.segment_type,
    topic: row.topic,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    focusRating: row.focus_rating,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function requireLifecycleResult(data: unknown): LifecycleResult {
  if (!data || typeof data !== "object") throw new Error("Invalid lifecycle response");
  return data as LifecycleResult;
}

export function createIdempotencyKey(operation: LifecycleOperation): string {
  return `studytrack-${operation}-${crypto.randomUUID()}`;
}

export async function startSession(client: SupabaseClient, input: StartSessionInput): Promise<LifecycleResult> {
  const value = startSessionSchema.parse(input);
  const { data, error } = await client.rpc("start_study_session", {
    p_idempotency_key: value.idempotencyKey,
    p_subject_id: value.subjectId,
    p_topic: value.topic ?? null,
    p_location_id: value.locationId ?? null
  });
  if (error) throw error;
  return requireLifecycleResult(data);
}

export async function pauseSession(client: SupabaseClient, input: PauseSessionInput): Promise<LifecycleResult> {
  const value = pauseSessionSchema.parse(input);
  const { data, error } = await client.rpc("pause_study_session", {
    p_idempotency_key: value.idempotencyKey,
    p_session_id: value.sessionId,
    p_focus_rating: value.focusRating,
    p_notes: value.notes ?? null
  });
  if (error) throw error;
  return requireLifecycleResult(data);
}

export async function resumeSession(client: SupabaseClient, input: ResumeSessionInput): Promise<LifecycleResult> {
  const value = resumeSessionSchema.parse(input);
  const { data, error } = await client.rpc("resume_study_session", {
    p_idempotency_key: value.idempotencyKey,
    p_session_id: value.sessionId,
    p_topic: value.topic ?? null
  });
  if (error) throw error;
  return requireLifecycleResult(data);
}

export async function endSession(client: SupabaseClient, input: EndSessionInput): Promise<LifecycleResult> {
  const value = endSessionSchema.parse(input);
  const { data, error } = await client.rpc("end_study_session", {
    p_idempotency_key: value.idempotencyKey,
    p_session_id: value.sessionId,
    p_notes: value.notes ?? null
  });
  if (error) throw error;
  return requireLifecycleResult(data);
}

export async function deleteSession(client: SupabaseClient, input: DeleteSessionInput): Promise<LifecycleResult> {
  const value = deleteSessionSchema.parse(input);
  const { data, error } = await client.rpc("delete_study_session", {
    p_idempotency_key: value.idempotencyKey,
    p_session_id: value.sessionId
  });
  if (error) throw error;
  return requireLifecycleResult(data);
}

export async function getOpenSession(client: SupabaseClient): Promise<{ session: Session; segments: Segment[] } | null> {
  const { data, error } = await client
    .from("study_sessions")
    .select("id, user_id, location_id, status, started_at, ended_at, notes, created_at, updated_at, study_segments(*)")
    .in("status", ["active", "paused"])
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const row = data as unknown as OpenSessionRow;
  return {
    session: mapSession(row),
    segments: row.study_segments.map(mapSegment)
  };
}

export async function getRecentSessions(client: SupabaseClient, limit = 5): Promise<Session[]> {
  const { data, error } = await client
    .from("study_sessions")
    .select("id, user_id, location_id, status, started_at, ended_at, notes, created_at, updated_at")
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as unknown as SessionRow[]).map(mapSession);
}
