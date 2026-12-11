"use client";

import { useCallback, useRef, useState } from "react";
import { createLifecycleActionCoordinator } from "../services/lifecycle-action";
import type { LifecycleOperation } from "../services/session.service";

type ActionTask<T> = (idempotencyKey: string) => Promise<T>;

export function useLifecycleAction() {
  const coordinatorRef = useRef(createLifecycleActionCoordinator());
  const [pendingOperation, setPendingOperation] = useState<LifecycleOperation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async <T,>(operation: LifecycleOperation, task: ActionTask<T>): Promise<T | null> => {
         if (coordinatorRef.current.isPending) return null;
    setPendingOperation(operation);
    setError(null);
    try {
           return await coordinatorRef.current.run(operation, task);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The request could not be completed";
      setError(message);
      throw caught;
    } finally {
      setPendingOperation(null);
    }
  }, []);

  const retry = useCallback(async () => {
         if (!coordinatorRef.current.hasRetry) return null;
         setPendingOperation(coordinatorRef.current.retryOperation);
         try { return await coordinatorRef.current.retry(); }
         finally { setPendingOperation(null); }
  }, [run]);

  return {
    run,
    retry,
    error,
    pendingOperation,
    isPending: pendingOperation !== null,
         hasRetry: coordinatorRef.current.hasRetry,
    clearError: () => setError(null)
  };
}
