import { calendarRangeBounds, type CalendarRange } from "@studytrack/shared";
import { goalInputSchema, type GoalInput } from "@studytrack/validation";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Goal = { id: string; userId: string; periodType: "daily" | "weekly"; periodStart: string; targetMinutes: number; createdAt: string; updatedAt: string };
export type GoalRevision = { id: string; goalId: string; userId: string; periodType: "daily" | "weekly"; periodStart: string; previousTargetMinutes: number; newTargetMinutes: number; changedAt: string; changedBy: string };

type GoalRow = { id: string; user_id: string; period_type: Goal["periodType"]; period_start: string; target_minutes: number; created_at: string; updated_at: string };
function mapGoal(row: GoalRow): Goal { return { id: row.id, userId: row.user_id, periodType: row.period_type, periodStart: row.period_start, targetMinutes: row.target_minutes, createdAt: row.created_at, updatedAt: row.updated_at }; }

export function currentGoalStart(timeZone: string, period: CalendarRange, reference = new Date()): string {
  return calendarRangeBounds(timeZone, period, reference).startDate;
}

export async function getCurrentGoals(client: SupabaseClient, timeZone: string, reference = new Date()): Promise<{ daily: Goal | null; weekly: Goal | null }> {
  const dailyStart = currentGoalStart(timeZone, "day", reference);
  const weeklyStart = currentGoalStart(timeZone, "week", reference);
  const { data, error } = await client.from("study_goals").select("id, user_id, period_type, period_start, target_minutes, created_at, updated_at").in("period_type", ["daily", "weekly"]).in("period_start", [dailyStart, weeklyStart]);
  if (error) throw error;
  const goals = (data ?? []) as unknown as GoalRow[];
  return { daily: goals.find((goal) => goal.period_type === "daily" && goal.period_start === dailyStart) ? mapGoal(goals.find((goal) => goal.period_type === "daily" && goal.period_start === dailyStart) as GoalRow) : null, weekly: goals.find((goal) => goal.period_type === "weekly" && goal.period_start === weeklyStart) ? mapGoal(goals.find((goal) => goal.period_type === "weekly" && goal.period_start === weeklyStart) as GoalRow) : null };
}

export async function listGoals(client: SupabaseClient): Promise<Goal[]> {
  const { data, error } = await client.from("study_goals").select("id, user_id, period_type, period_start, target_minutes, created_at, updated_at").order("period_start", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as unknown as GoalRow[]).map(mapGoal);
}

export async function listGoalRevisions(client: SupabaseClient): Promise<GoalRevision[]> {
  const { data, error } = await client.from("study_goal_revisions").select("id, goal_id, user_id, period_type, period_start, previous_target_minutes, new_target_minutes, changed_at, changed_by").order("changed_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, goalId: row.goal_id, userId: row.user_id, periodType: row.period_type, periodStart: row.period_start, previousTargetMinutes: row.previous_target_minutes, newTargetMinutes: row.new_target_minutes, changedAt: row.changed_at, changedBy: row.changed_by })) as GoalRevision[];
}

export async function upsertGoal(client: SupabaseClient, input: GoalInput): Promise<Goal> {
  const value = goalInputSchema.parse(input);
  const { data, error } = await client.rpc("upsert_study_goal", { p_period_type: value.periodType, p_period_start: value.periodStart, p_target_minutes: value.targetMinutes });
  if (error) throw error;
  return data as Goal;
}

