import { focusSecondsWithinBounds, localDayBounds } from "@studytrack/shared";
import type { SupabaseClient } from "@supabase/supabase-js";

type FocusRow = {
  segment_type: "focus" | "break";
  started_at: string;
  ended_at: string | null;
};

export async function getTodayFocusSeconds(client: SupabaseClient, timeZone: string, reference = new Date()): Promise<number> {
  const { data, error } = await client
    .from("study_segments")
    .select("segment_type, started_at, ended_at")
    .eq("segment_type", "focus");
  if (error) throw error;

  const segments = (data as unknown as FocusRow[]).map((segment) => ({
    segmentType: segment.segment_type,
    startedAt: segment.started_at,
    endedAt: segment.ended_at
  }));
  return focusSecondsWithinBounds(segments, localDayBounds(timeZone, reference), reference.getTime());
}
