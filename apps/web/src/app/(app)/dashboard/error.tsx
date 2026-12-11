"use client";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="empty-panel large-panel"><p className="empty-title">Dashboard data could not load.</p><p className="muted">Your sessions are safe. Retry the dashboard or check the development server log for the underlying data error.</p><button className="button" type="button" onClick={reset}>Retry dashboard</button></section>;
}
