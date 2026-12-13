"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function GoalsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Goals could not load." description="Your saved targets are unchanged. Retry goals to load the latest progress." actionLabel="Retry goals" onAction={reset} />;
}
