import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy overview",
  description: "A plain-language overview of the data StudyTrack stores and how it is used."
};

export default function PrivacyPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <Link className="landing-brand" href="/">
          <span className="landing-brand-mark" aria-hidden="true">S</span>
          <span>StudyTrack</span>
        </Link>
        <Link className="text-link" href="/login">Sign in</Link>
      </header>

      <article className="policy-content">
        <p className="landing-kicker">Privacy overview</p>
        <h1>Study data should stay understandable.</h1>
        <p className="policy-lede">
          This plain-language overview explains what StudyTrack stores for the product to work.
          It is product documentation, not legal advice or a substitute for a reviewed privacy notice.
        </p>

        <div className="policy-grid">
          <section className="policy-card">
            <p className="label">What is stored</p>
            <h2>Your study workspace</h2>
            <p>StudyTrack stores your Supabase Auth account identity, profile settings, subjects, study sessions, focus and break segments, planner goals, and planner tasks.</p>
            <p>Profile settings include your optional display name, profile timezone, and daily goal. Session records may include topics, notes, focus ratings, and timestamps that you provide.</p>
          </section>

          <section className="policy-card policy-card-mint">
            <p className="label">Why it is stored</p>
            <h2>To show your own progress</h2>
            <p>The data is used to operate the authenticated workspace, recover session state, calculate timezone-aware focus summaries, show history, and organize planner deadlines.</p>
            <p>Analytics are derived from recorded study data. An active timer is not treated as proof that you are studying.</p>
          </section>

          <section className="policy-card policy-card-sky">
            <p className="label">What we do not collect</p>
            <h2>No hidden monitoring</h2>
            <p>StudyTrack is designed for manual tracking. It does not use screenshots, keystroke logging, message capture, or hidden activity monitoring to infer study behavior.</p>
          </section>

          <section className="policy-card policy-card-lavender">
            <p className="label">Your account</p>
            <h2>Open decisions</h2>
            <p>Self-service account deletion and data export are not currently available in the deployed product. A reviewed request process and retention policy must be defined before a public pilot.</p>
            <p>Until then, do not invite external pilot users without recording the project owner&apos;s approved support and deletion contact.</p>
          </section>
        </div>

        <section className="policy-note">
          <p className="label">Before launch</p>
          <h2>Keep the promise precise.</h2>
          <p>This page should be reviewed and replaced or expanded with the project&apos;s approved privacy notice, retention details, deletion procedure, export procedure, and support contact before external users are invited.</p>
        </section>

        <Link className="button" href="/">Back to StudyTrack</Link>
      </article>
    </main>
  );
}
