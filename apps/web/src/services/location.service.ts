import type { SupabaseClient } from "@supabase/supabase-js";

export type Location = { id: string; name: string; isArchived: boolean };

type LocationRow = { id: string; name: string; is_archived: boolean };

export async function listLocations(client: SupabaseClient): Promise<Location[]> {
  const { data, error } = await client.from("locations").select("id, name, is_archived").order("normalized_name", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as unknown as LocationRow[]).map((row) => ({ id: row.id, name: row.name, isArchived: row.is_archived }));
}
