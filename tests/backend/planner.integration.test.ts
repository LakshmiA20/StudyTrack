import { describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { currentGoalStart } from "../../apps/web/src/services/goal.service";
import fs from "node:fs";
import path from "node:path";

function loadLocalEnv() {
  const file = path.resolve(process.cwd(), "apps/web/.env.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
}

loadLocalEnv();

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "STUDYTRACK_TEST_EMAIL",
  "STUDYTRACK_TEST_PASSWORD",
  "STUDYTRACK_TEST_SUBJECT_ID"
] as const;

for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Missing ${name}. Run the dedicated fixture setup and set its non-secret IDs in the current shell.`);
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const email = process.env.STUDYTRACK_TEST_EMAIL!;
const password = process.env.STUDYTRACK_TEST_PASSWORD!;
const subjectId = process.env.STUDYTRACK_TEST_SUBJECT_ID!;

function key(label: string) {
  return `__studytrack_${label}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

async function signedInClient(): Promise<SupabaseClient> {
  const client = createClient(url, anonKey);
  const result = await client.auth.signInWithPassword({ email, password });
  expect(result.error).toBeNull();
  const user = await client.auth.getUser();
  expect(user.error).toBeNull();
  expect(user.data.user?.user_metadata?.studytrackDedicatedTestUser).toBe(true);
  const subject = await client.from("subjects").select("id, user_id").eq("id", subjectId).single();
  expect(subject.error).toBeNull();
  expect(subject.data?.user_id).toBe(user.data.user?.id);
  return client;
}

describe("StudyTrack planner RPC integration", () => {
  it("converges concurrent identical task creates to one task", async () => {
    const firstClient = await signedInClient();
    const secondClient = await signedInClient();
    const idempotencyKey = key("planner-concurrent-create");
    let taskId: string | null = null;
    const input = {
      p_idempotency_key: idempotencyKey,
      p_title: "__studytrack_integration__ planner concurrency",
      p_description: null,
      p_subject_id: subjectId,
      p_topic: null,
      p_estimated_minutes: 30,
      p_due_at: null,
      p_priority: "medium"
    };

    try {
      const results = await Promise.all([
        firstClient.rpc("create_study_task", input),
        secondClient.rpc("create_study_task", input)
      ]);
      expect(results[0].error).toBeNull();
      expect(results[1].error).toBeNull();
      taskId = results[0].data?.id ?? results[1].data?.id ?? null;
      expect(taskId).not.toBeNull();
      expect(results[0].data.id).toBe(results[1].data.id);

      const count = await firstClient.from("study_tasks").select("id", { count: "exact", head: true }).eq("id", taskId!);
      expect(count.error).toBeNull();
      expect(count.count).toBe(1);
    } finally {
      if (taskId) await firstClient.rpc("delete_study_task", { p_task_id: taskId });
    }
  });

  it("converges concurrent identical goal upserts without creating duplicates", async () => {
    const goalId = process.env.STUDYTRACK_TEST_GOAL_ID;
    if (!goalId) throw new Error("Missing STUDYTRACK_TEST_GOAL_ID. Provide an existing current goal belonging to the dedicated test user.");
    const firstClient = await signedInClient();
    const secondClient = await signedInClient();
    const profile = await firstClient.from("profiles").select("timezone").single();
    expect(profile.error).toBeNull();
    const periodStart = currentGoalStart(profile.data.timezone, "day");
    const existing = await firstClient.from("study_goals").select("id, user_id, period_type, period_start, target_minutes").eq("id", goalId).single();
    expect(existing.error).toBeNull();
    expect(existing.data.user_id).toBe((await firstClient.auth.getUser()).data.user?.id);
    expect(existing.data.period_type).toBe("daily");
    expect(existing.data.period_start).toBe(periodStart);

    const results = await Promise.all([
      firstClient.rpc("upsert_study_goal", { p_period_type: "daily", p_period_start: periodStart, p_target_minutes: existing.data.target_minutes }),
      secondClient.rpc("upsert_study_goal", { p_period_type: "daily", p_period_start: periodStart, p_target_minutes: existing.data.target_minutes })
    ]);
    expect(results[0].error).toBeNull();
    expect(results[1].error).toBeNull();
    expect(results[0].data.id).toBe(goalId);
    expect(results[1].data.id).toBe(goalId);
  });
});
