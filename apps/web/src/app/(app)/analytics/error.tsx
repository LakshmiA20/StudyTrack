"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function AnalyticsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Analytics could not load." description="Refresh the page and try again. Your recorded sessions are unchanged." actionLabel="Retry analytics" onAction={reset} />;
}
