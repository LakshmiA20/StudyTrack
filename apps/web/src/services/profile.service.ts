import { profileUpdateSchema, type ProfileUpdate } from "@studytrack/validation";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Profile = {
  id: string;
  displayName: string | null;
  timezone: string;
  dailyGoalMinutes: number;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  timezone: string;
  daily_goal_minutes: number;
};

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    timezone: row.timezone,
    dailyGoalMinutes: row.daily_goal_minutes
  };
}

export async function getProfile(client: SupabaseClient): Promise<Profile> {
  const { data, error } = await client
    .from("profiles")
    .select("id, display_name, timezone, daily_goal_minutes")
    .single();
  if (error) throw error;
  return mapProfile(data as unknown as ProfileRow);
}

export async function updateProfile(client: SupabaseClient, input: ProfileUpdate): Promise<Profile> {
  const value = profileUpdateSchema.parse(input);
  const current = await getProfile(client);
  const { data, error } = await client.rpc("update_profile", {
    p_display_name: value.displayName ?? current.displayName,
    p_timezone: value.timezone ?? current.timezone,
    p_daily_goal_minutes: value.dailyGoalMinutes ?? current.dailyGoalMinutes
  });
  if (error) throw error;
  return data as Profile;
}

export async function repairProfile(client: SupabaseClient): Promise<Profile> {
  const { data, error } = await client.rpc("repair_profile");
  if (error) throw error;
  return data as Profile;
}
