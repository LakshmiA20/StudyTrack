"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Dashboard data could not load." description="Your sessions are safe. Retry the dashboard or check the development server log for the underlying data error." actionLabel="Retry dashboard" onAction={reset} />;
}
