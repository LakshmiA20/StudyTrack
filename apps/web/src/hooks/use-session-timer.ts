"use client";

import { focusElapsedSeconds } from "@studytrack/shared";
import { useEffect, useState } from "react";
import type { Segment } from "@studytrack/shared";

export function useSessionTimer(segments: readonly Segment[] | null) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!segments) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [segments]);

  return {
    now,
    focusSeconds: segments ? focusElapsedSeconds(segments, now) : 0
  };
}
