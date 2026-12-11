import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  assertDedicatedTestUser,
  deriveSecondaryEmail,
  FIXTURE_PREFIX
} from "./fixture-safety.mjs";

export function loadLocalEnv() {
  const file = path.resolve(process.cwd(), "apps/web/.env.local");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
  }
}

export function requiredEnvironment() {
  loadLocalEnv();
  const names = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "STUDYTRACK_TEST_EMAIL",
    "STUDYTRACK_TEST_PASSWORD"
  ];
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing required local variables: ${missing.join(", ")}. Set them in the current shell; do not paste secrets into chat.`);
  }
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    email: process.env.STUDYTRACK_TEST_EMAIL,
    password: process.env.STUDYTRACK_TEST_PASSWORD
  };
}

export async function ensureDedicatedUser(admin, userEmail, password, role) {
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw listed.error;
  const existing = listed.data.users.find((user) => user.email === userEmail);
  if (existing) {
    assertDedicatedTestUser(existing, userEmail, role);
    const updated = await admin.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true
    });
    if (updated.error) throw updated.error;
    return assertDedicatedTestUser(updated.data.user, userEmail, role);
  }

  const created = await admin.auth.admin.createUser({
    email: userEmail,
    password,
    email_confirm: true,
    user_metadata: { studytrackDedicatedTestUser: true }
  });
  if (created.error) throw created.error;
  return assertDedicatedTestUser(created.data.user, userEmail, role);
}

export async function removeFixtureRows(admin, userIds) {
  const result = await admin.rpc("cleanup_studytrack_test_fixtures", {
    p_user_ids: userIds
  });
  if (result.error) throw result.error;
  return result.data;
}

export async function main() {
  const env = requiredEnvironment();
  const secondaryEmail = deriveSecondaryEmail(env.email);
  const admin = createClient(env.url, env.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const anon = createClient(env.url, env.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const primary = await ensureDedicatedUser(admin, env.email, env.password, "primary");
  const secondary = await ensureDedicatedUser(admin, secondaryEmail, env.password, "secondary");

  // Both identities are verified before any fixture-row deletion.
  await removeFixtureRows(admin, [primary.id, secondary.id]);

  const subjects = await admin.rpc("create_studytrack_fixture_subjects", {
    p_primary_user_id: primary.id,
    p_secondary_user_id: secondary.id
  });
  if (subjects.error) throw subjects.error;

  const primarySubjectId = subjects.data.primarySubjectId;
  const secondarySubjectId = subjects.data.secondarySubjectId;

  const signIn = await anon.auth.signInWithPassword({ email: secondaryEmail, password: env.password });
  if (signIn.error) throw signIn.error;

  const session = await anon.rpc("start_study_session", {
    p_idempotency_key: `${FIXTURE_PREFIX}fixture-${Date.now()}`,
    p_subject_id: secondarySubjectId,
    p_topic: `${FIXTURE_PREFIX}fixture-session`,
    p_location_id: null
  });
  if (session.error) throw session.error;

  // Only non-secret IDs are emitted.
  console.log(JSON.stringify({
    subjectId: primarySubjectId,
    sessionId: session.data.session.id
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Fixture setup failed:", error.message ?? "unknown error");
    process.exitCode = 1;
  });
}

