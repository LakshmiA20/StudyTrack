"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function SessionError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Session workspace could not load." description="No lifecycle action was changed. Retry the workspace before starting another session." actionLabel="Retry session" onAction={reset} />;
}
