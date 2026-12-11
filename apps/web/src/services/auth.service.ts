import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AuthCredentials = {
  email: string;
  password: string;
};

export async function getCurrentUser(client: SupabaseClient): Promise<User | null> {
  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function signIn(client: SupabaseClient, credentials: AuthCredentials) {
  const { data, error } = await client.auth.signInWithPassword(credentials);
  if (error) throw error;
  return data;
}

export async function signUp(client: SupabaseClient, credentials: AuthCredentials) {
  const { data, error } = await client.auth.signUp(credentials);
  if (error) throw error;
  return data;
}

export async function signOut(client: SupabaseClient): Promise<void> {
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
