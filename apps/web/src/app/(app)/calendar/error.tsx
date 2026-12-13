"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function CalendarError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Calendar could not load." description="Your planner tasks are unchanged. Retry the calendar or return to the planner." actionLabel="Retry calendar" onAction={reset} />;
}
