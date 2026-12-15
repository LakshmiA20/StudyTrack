import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export type Location = { id: string; name: string; isArchived: boolean };
const locationInputSchema = z.object({ name: z.string().trim().min(1).max(100) });
export type LocationInput = z.infer<typeof locationInputSchema>;

type LocationRow = { id: string; name: string; is_archived: boolean };

export async function listLocations(client: SupabaseClient): Promise<Location[]> {
  const { data, error } = await client.from("locations").select("id, name, is_archived").order("normalized_name", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as unknown as LocationRow[]).map((row) => ({ id: row.id, name: row.name, isArchived: row.is_archived }));
}

export async function createLocation(client: SupabaseClient, input: LocationInput): Promise<Location> {
  const value = locationInputSchema.parse(input);
  const { data, error } = await client.rpc("create_location", { p_name: value.name });
  if (error) throw error;
  return data as Location;
}

export async function renameLocation(client: SupabaseClient, locationId: string, input: LocationInput): Promise<Location> {
  const value = locationInputSchema.parse(input);
  const { data, error } = await client.rpc("rename_location", { p_location_id: locationId, p_name: value.name });
  if (error) throw error;
  return data as Location;
}

export async function archiveLocation(client: SupabaseClient, locationId: string): Promise<Location> {
  const { data, error } = await client.rpc("archive_location", { p_location_id: locationId });
  if (error) throw error;
  return data as Location;
}
