"use client";

type FeedbackStateProps = {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
};

export function FeedbackState({ title, description, actionLabel, onAction }: FeedbackStateProps) {
  return (
    <section className="empty-panel large-panel" role="alert">
      <p className="empty-title">{title}</p>
      <p className="muted">{description}</p>
      <button className="button" type="button" onClick={onAction}>{actionLabel}</button>
    </section>
  );
}
