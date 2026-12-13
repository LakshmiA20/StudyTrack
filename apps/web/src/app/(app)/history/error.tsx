"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function HistoryError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="History could not load." description="Your recorded sessions are unchanged. Retry history or check the development server log for the underlying data error." actionLabel="Retry history" onAction={reset} />;
}
