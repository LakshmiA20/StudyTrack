import { describe, expect, it } from "vitest";
import {
  assertDedicatedTestUser,
  deriveSecondaryEmail,
  verifyCleanupAccounts
} from "./fixture-safety.mjs";

const primaryEmail = "studytrack-test@example.invalid";
const secondaryEmail = deriveSecondaryEmail(primaryEmail);
const marked = (email: string) => ({
  email,
  user_metadata: { studytrackDedicatedTestUser: true }
});

describe("dedicated fixture account safety", () => {
  it("derives a distinct secondary account", () => {
    expect(secondaryEmail).toBe("studytrack-test+secondary@example.invalid");
  });

  it("accepts only a marked existing account", () => {
    expect(assertDedicatedTestUser(marked(primaryEmail), primaryEmail, "primary").email).toBe(primaryEmail);
  });

  it("rejects an existing unmarked setup account", () => {
    expect(() => assertDedicatedTestUser({ email: primaryEmail, user_metadata: {} }, primaryEmail, "primary")).toThrow("unmarked");
  });

  it("rejects an existing unmarked cleanup account before deletion", () => {
    expect(() => verifyCleanupAccounts(
      { email: primaryEmail, user_metadata: {} },
      marked(secondaryEmail),
      primaryEmail,
      secondaryEmail
    )).toThrow("unmarked");
  });

  it("rejects an account with the wrong identity", () => {
    expect(() => assertDedicatedTestUser(marked("other@example.invalid"), primaryEmail, "primary")).toThrow("identity mismatch");
  });
});

