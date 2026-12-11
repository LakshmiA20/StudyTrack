import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export type Subject = {
  id: string;
  name: string;
  color: string | null;
  isArchived: boolean;
};

const subjectInputSchema = z.object({ name: z.string().trim().min(1).max(100), color: z.string().trim().max(30).nullable().optional() });
export type SubjectInput = z.infer<typeof subjectInputSchema>;

type SubjectRow = {
  id: string;
  name: string;
  color: string | null;
  is_archived: boolean;
};

export async function listSubjects(client: SupabaseClient): Promise<Subject[]> {
  const { data, error } = await client
    .from("subjects")
    .select("id, name, color, is_archived")
    .order("normalized_name", { ascending: true });
  if (error) throw error;

  return (data as unknown as SubjectRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    isArchived: row.is_archived
  }));
}

export async function createSubject(client: SupabaseClient, input: SubjectInput): Promise<Subject> {
  const value = subjectInputSchema.parse(input);
  const { data, error } = await client.rpc("create_subject", { p_name: value.name, p_color: value.color ?? null });
  if (error) throw error;
  return data as Subject;
}
