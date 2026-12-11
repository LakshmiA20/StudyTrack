"use client";

export default function HistoryError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="empty-panel large-panel"><p className="empty-title">History could not load.</p><p className="muted">Your recorded sessions are unchanged. Retry history or check the development server log for the underlying data error.</p><button className="button" type="button" onClick={reset}>Retry history</button></section>;
}
