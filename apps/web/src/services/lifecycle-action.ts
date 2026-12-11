import { createIdempotencyKey, type LifecycleOperation } from "./session.service";

export type LifecycleTask<T> = (idempotencyKey: string) => Promise<T>;

export function createLifecycleActionCoordinator() {
  let pending = false;
  let retryAction: { operation: LifecycleOperation; idempotencyKey: string; task: LifecycleTask<unknown> } | null = null;

  async function run<T>(operation: LifecycleOperation, task: LifecycleTask<T>): Promise<T | null> {
    if (pending) return null;
    pending = true;
    const idempotencyKey = retryAction?.operation === operation ? retryAction.idempotencyKey : createIdempotencyKey(operation);
    try {
      const result = await task(idempotencyKey);
      retryAction = null;
      return result;
    } catch (error) {
      retryAction = { operation, idempotencyKey, task: task as LifecycleTask<unknown> };
      throw error;
    } finally {
      pending = false;
    }
  }

  return {
    run,
    retry: () => retryAction ? run(retryAction.operation, retryAction.task) : Promise.resolve(null),
    get isPending() { return pending; },
    get hasRetry() { return retryAction !== null; },
    get retryOperation() { return retryAction?.operation ?? null; }
  };
}
