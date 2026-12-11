import { describe, expect, it, vi } from "vitest";
import { canonicalizeTaskCreatePayload, prepareTaskCreateAttempt, type TaskCreateAttempt } from "./task.service";

const base = {
  title: " Read chapter ",
  description: " Notes ",
  subjectId: "00000000-0000-0000-0000-000000000001",
  topic: " Limits ",
  estimatedMinutes: 30,
  dueAt: "2030-01-01T10:00:00.000Z",
  priority: "medium" as const
};

describe("task create idempotency keys", () => {
  it("canonicalizes validated payloads before key association", () => {
    expect(canonicalizeTaskCreatePayload(base)).toBe(canonicalizeTaskCreatePayload({ ...base, title: "Read chapter", description: "Notes", topic: "Limits" }));
  });

  it("reuses the key only for the identical submitted payload", () => {
    const createKey = vi.fn(() => "key-one-123456789");
    const first = prepareTaskCreateAttempt(null, base, createKey);
    const retry = prepareTaskCreateAttempt(first, { ...base }, createKey);
    expect(retry).toBe(first);
    expect(createKey).toHaveBeenCalledOnce();
  });

  it("generates a new key when the submitted payload changes", () => {
    const attempts: TaskCreateAttempt[] = [];
    const createKey = vi.fn(() => `key-${attempts.length + 1}-123456`);
    attempts.push(prepareTaskCreateAttempt(null, base, createKey));
    const changed = prepareTaskCreateAttempt(attempts[0], { ...base, estimatedMinutes: 45 }, createKey);
    expect(changed.idempotencyKey).not.toBe(attempts[0].idempotencyKey);
    expect(changed.canonicalPayload).not.toBe(attempts[0].canonicalPayload);
    expect(createKey).toHaveBeenCalledTimes(2);
  });

  it("does not create a key until a submission attempt is prepared", () => {
    const createKey = vi.fn(() => "key-one-123456789");
    expect(createKey).not.toHaveBeenCalled();
    prepareTaskCreateAttempt(null, base, createKey);
    expect(createKey).toHaveBeenCalledOnce();
  });
});
