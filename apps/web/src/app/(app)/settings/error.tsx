"use client";

import { FeedbackState } from "../../../components/ui/feedback-state";

export default function SettingsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FeedbackState title="Settings could not load." description="Your profile and subjects are unchanged. Retry settings to load the latest values." actionLabel="Retry settings" onAction={reset} />;
}
