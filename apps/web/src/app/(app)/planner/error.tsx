"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function PlannerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Planner could not load." description="Your tasks are unchanged. Retry the planner to load the latest plan." actionLabel="Retry planner" onAction={reset} />;
}
