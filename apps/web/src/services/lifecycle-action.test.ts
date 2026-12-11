import { describe, expect, it } from "vitest";
import { createLifecycleActionCoordinator } from "./lifecycle-action";

describe("lifecycle action coordination", () => {
  it("prevents duplicate requests while the first request is pending", async () => {
    const coordinator = createLifecycleActionCoordinator();
    let resolve!: (value: string) => void;
    const first = coordinator.run("start", () => new Promise<string>((done) => { resolve = done; }));
    expect(await coordinator.run("start", async () => "duplicate")).toBeNull();
    resolve("accepted");
    await expect(first).resolves.toBe("accepted");
  });

  it("reuses the same idempotency key when retrying a failed request", async () => {
    const coordinator = createLifecycleActionCoordinator();
    const keys: string[] = [];
    let attempts = 0;
    const task = async (key: string) => {
      keys.push(key);
      attempts += 1;
      if (attempts === 1) throw new Error("temporary network failure");
      return "accepted";
    };
    await expect(coordinator.run("pause", task)).rejects.toThrow("temporary network failure");
    expect(coordinator.hasRetry).toBe(true);
    await expect(coordinator.retry()).resolves.toBe("accepted");
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(coordinator.hasRetry).toBe(false);
  });

  it("keeps the failed action available after lifecycle errors", async () => {
    const coordinator = createLifecycleActionCoordinator();
    await expect(coordinator.run("end", async () => { throw new Error("invalid transition"); })).rejects.toThrow("invalid transition");
    expect(coordinator.isPending).toBe(false);
    expect(coordinator.hasRetry).toBe(true);
  });
});
