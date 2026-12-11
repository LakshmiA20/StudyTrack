export const FIXTURE_PREFIX = "__studytrack_integration__";

export function deriveSecondaryEmail(email) {
  const at = email.indexOf("@");
  if (at <= 0) throw new Error("STUDYTRACK_TEST_EMAIL must be a valid email address");
  return email.slice(0, at) + "+secondary" + email.slice(at);
}

export function assertDedicatedTestUser(user, expectedEmail, role) {
  if (!user) {
    throw new Error(`Dedicated ${role} test account was not found: ${expectedEmail}`);
  }
  if (user.email !== expectedEmail) {
    throw new Error(`Dedicated ${role} test account identity mismatch`);
  }
  if (user.user_metadata?.studytrackDedicatedTestUser !== true) {
    throw new Error(`Refusing to use existing unmarked ${role} account ${expectedEmail}`);
  }
  return user;
}

export function verifyCleanupAccounts(primary, secondary, primaryEmail, secondaryEmail) {
  assertDedicatedTestUser(primary, primaryEmail, "primary");
  assertDedicatedTestUser(secondary, secondaryEmail, "secondary");
  return { primary, secondary };
}

