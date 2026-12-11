"use client";

export default function AnalyticsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="empty-panel large-panel"><p className="empty-title">Analytics could not load.</p><p className="muted">Refresh the page and try again. Your recorded sessions are unchanged.</p><button className="button" type="button" onClick={reset}>Retry analytics</button></section>;
}
