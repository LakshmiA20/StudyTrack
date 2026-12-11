import { describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { deriveSecondaryEmail } from "./fixture-safety.mjs";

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
  "STUDYTRACK_TEST_SUBJECT_ID",
  "STUDYTRACK_TEST_SESSION_ID"
] as const;

for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Missing ${name}. Run tests/backend/setup-lifecycle-fixtures.mjs first and set its non-secret IDs in the current shell.`);
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const email = process.env.STUDYTRACK_TEST_EMAIL!;
const password = process.env.STUDYTRACK_TEST_PASSWORD!;
const secondaryEmail = deriveSecondaryEmail(email);
const subjectId = process.env.STUDYTRACK_TEST_SUBJECT_ID!;
const fixtureSessionId = process.env.STUDYTRACK_TEST_SESSION_ID!;
const fixtureTopic = "__studytrack_integration__";

async function signedInClient(accountEmail = email): Promise<SupabaseClient> {
  const client = createClient(url, anonKey);
  const result = await client.auth.signInWithPassword({ email: accountEmail, password });
  expect(result.error).toBeNull();
  return client;
}

async function signedInSecondaryClient(): Promise<SupabaseClient> {
  return signedInClient(secondaryEmail);
}

function key(label: string) {
  return `__studytrack_${label}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function expectRpcError(result: { error: { message: string } | null }, expected: string) {
  expect(result.error).not.toBeNull();
  expect(result.error?.message).toContain(expected);
}

describe("StudyTrack lifecycle RPC integration", () => {
  it("runs start, pause, resume, end, and delete", async () => {
    const client = await signedInClient();
    const started = await client.rpc("start_study_session", {
      p_idempotency_key: key("complete-start"),
      p_subject_id: subjectId,
      p_topic: fixtureTopic,
      p_location_id: null
    });
    expect(started.error).toBeNull();

    const sessionId = started.data.session.id;
    const paused = await client.rpc("pause_study_session", {
      p_idempotency_key: key("complete-pause"),
      p_session_id: sessionId,
      p_focus_rating: 4,
      p_notes: fixtureTopic
    });
    expect(paused.error).toBeNull();

    const resumed = await client.rpc("resume_study_session", {
      p_idempotency_key: key("complete-resume"),
      p_session_id: sessionId,
      p_topic: `${fixtureTopic}-resumed`
    });
    expect(resumed.error).toBeNull();

    const ended = await client.rpc("end_study_session", {
      p_idempotency_key: key("complete-end"),
      p_session_id: sessionId,
      p_notes: fixtureTopic
    });
    expect(ended.error).toBeNull();

    const deleted = await client.rpc("delete_study_session", {
      p_idempotency_key: key("complete-delete"),
      p_session_id: sessionId
    });
    expect(deleted.error).toBeNull();
    expect(deleted.data.session.id).toBe(sessionId);
  });

  it("replays an identical start request without creating a second session", async () => {
    const client = await signedInClient();
    const idempotencyKey = key("retry-start");
    const input = {
      p_idempotency_key: idempotencyKey,
      p_subject_id: subjectId,
      p_topic: fixtureTopic,
      p_location_id: null
    };

    const first = await client.rpc("start_study_session", input);
    const second = await client.rpc("start_study_session", input);
    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(second.data.session.id).toBe(first.data.session.id);
    expect(second.data.replayed).toBe(true);

    const ended = await client.rpc("end_study_session", {
      p_idempotency_key: key("retry-cleanup"),
      p_session_id: first.data.session.id,
      p_notes: fixtureTopic
    });
    expect(ended.error).toBeNull();
  });

  it("rejects authenticated direct lifecycle-table mutation", async () => {
    const client = await signedInClient();
    const user = await client.auth.getUser();
    expect(user.data.user).not.toBeNull();

    const result = await client.from("study_sessions").insert({
      user_id: user.data.user!.id,
      status: "active",
      started_at: new Date().toISOString()
    });
    expect(result.error).not.toBeNull();
  });

  it("converges concurrent identical end requests to one result", async () => {
    const firstClient = await signedInSecondaryClient();
    const secondClient = await signedInSecondaryClient();
    const owner = await firstClient.auth.getUser();
    expect(owner.error).toBeNull();
    expect(owner.data.user).not.toBeNull();
    const ownership = await firstClient
      .from("study_sessions")
      .select("user_id")
      .eq("id", fixtureSessionId)
      .single();
    expect(ownership.error).toBeNull();
    expect(ownership.data?.user_id).toBe(owner.data.user!.id);
    const idempotencyKey = key("concurrent-end");

    const results = await Promise.all([
      firstClient.rpc("end_study_session", {
        p_idempotency_key: idempotencyKey,
        p_session_id: fixtureSessionId,
        p_notes: fixtureTopic
      }),
      secondClient.rpc("end_study_session", {
        p_idempotency_key: idempotencyKey,
        p_session_id: fixtureSessionId,
        p_notes: fixtureTopic
      })
    ]);

    expect(results[0].error).toBeNull();
    expect(results[1].error).toBeNull();
    expect(results[0].data.session.id).toBe(fixtureSessionId);
    expect(results[1].data.session.id).toBe(fixtureSessionId);
    expect(results.filter((result) => result.data.replayed === true)).toHaveLength(1);
  });

  it("rejects cross-user access and invalid lifecycle transitions", async () => {
    const client = await signedInClient();
    const foreignEnd = await client.rpc("end_study_session", {
      p_idempotency_key: key("foreign-end"),
      p_session_id: fixtureSessionId,
      p_notes: fixtureTopic
    });
    expectRpcError(foreignEnd, "SESSION_NOT_FOUND");

    const foreignRead = await client
      .from("study_sessions")
      .select("id")
      .eq("id", fixtureSessionId);
    expect(foreignRead.error).toBeNull();
    expect(foreignRead.data).toHaveLength(0);

    const started = await client.rpc("start_study_session", {
      p_idempotency_key: key("invalid-start"),
      p_subject_id: subjectId,
      p_topic: fixtureTopic,
      p_location_id: null
    });
    expect(started.error).toBeNull();

    const sessionId = started.data.session.id;
    const resumeWhileActive = await client.rpc("resume_study_session", {
      p_idempotency_key: key("invalid-resume"),
      p_session_id: sessionId,
      p_topic: fixtureTopic
    });
    expectRpcError(resumeWhileActive, "SESSION_NOT_PAUSED");

    const paused = await client.rpc("pause_study_session", {
      p_idempotency_key: key("invalid-pause-first"),
      p_session_id: sessionId,
      p_focus_rating: 3,
      p_notes: fixtureTopic
    });
    expect(paused.error).toBeNull();

    const pausedAgain = await client.rpc("pause_study_session", {
      p_idempotency_key: key("invalid-pause-second"),
      p_session_id: sessionId,
      p_focus_rating: 3,
      p_notes: fixtureTopic
    });
    expectRpcError(pausedAgain, "SESSION_NOT_ACTIVE");

    const resumed = await client.rpc("resume_study_session", {
      p_idempotency_key: key("invalid-resume-valid"),
      p_session_id: sessionId,
      p_topic: fixtureTopic
    });
    expect(resumed.error).toBeNull();

    const ended = await client.rpc("end_study_session", {
      p_idempotency_key: key("invalid-end-first"),
      p_session_id: sessionId,
      p_notes: fixtureTopic
    });
    expect(ended.error).toBeNull();

    const endedAgain = await client.rpc("end_study_session", {
      p_idempotency_key: key("invalid-end-second"),
      p_session_id: sessionId,
      p_notes: fixtureTopic
    });
    expectRpcError(endedAgain, "SESSION_ALREADY_COMPLETED");

    const deleted = await client.rpc("delete_study_session", {
      p_idempotency_key: key("invalid-cleanup"),
      p_session_id: sessionId
    });
    expect(deleted.error).toBeNull();
  });
});

