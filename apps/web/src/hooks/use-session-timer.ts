"use client";

import { focusElapsedSeconds } from "@studytrack/shared";
import { useEffect, useState } from "react";
import type { Segment } from "@studytrack/shared";

export function resolveSessionTimerFocusSeconds(
  segments: readonly Segment[] | null,
  now: number | null
): number {
  return segments && now !== null ? focusElapsedSeconds(segments, now) : 0;
}

export function useSessionTimer(segments: readonly Segment[] | null) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!segments) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [segments]);

  return {
    now,
    focusSeconds: resolveSessionTimerFocusSeconds(segments, now)
  };
}
