import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  assertDedicatedTestUser,
  deriveSecondaryEmail,
  verifyCleanupAccounts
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
    "SUPABASE_SERVICE_ROLE_KEY",
    "STUDYTRACK_TEST_EMAIL"
  ];
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing required local variables: ${missing.join(", ")}`);
  }
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    email: process.env.STUDYTRACK_TEST_EMAIL
  };
}

export async function findUser(admin, userEmail) {
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw listed.error;
  return listed.data.users.find((user) => user.email === userEmail);
}

export async function cleanupUser(admin, users) {
  const identities = Array.isArray(users) ? users : [users];
  if (identities.some((user) => !user)) {
    throw new Error("Refusing cleanup because a dedicated test account was not found");
  }
  for (const user of identities) {
    assertDedicatedTestUser(user, user.email, "cleanup");
  }

  const result = await admin.rpc("cleanup_studytrack_test_fixtures", {
    p_user_ids: identities.map((user) => user.id)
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

  const primary = await findUser(admin, env.email);
  const secondary = await findUser(admin, secondaryEmail);

  // Verify both identities before the first delete operation.
  verifyCleanupAccounts(primary, secondary, env.email, secondaryEmail);
  await cleanupUser(admin, [primary, secondary]);
  console.log("Dedicated StudyTrack integration fixtures cleaned.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Fixture cleanup failed:", error.message ?? "unknown error");
    process.exitCode = 1;
  });
}

