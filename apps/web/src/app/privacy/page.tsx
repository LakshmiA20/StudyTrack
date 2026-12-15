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
            <h2>Retention and account requests</h2>
            <p>Pilot-account study data is approved for retention until 30 days after pilot closure. The Pilot project owner is responsible for enforcing that period.</p>
            <p>Account deletion is a manual process. Request it by email or through the in-app support page and allow up to 30 days for completion.</p>
            <p>Data export is also manual and uses CSV format. Request a copy through email or the in-app support page and allow up to 7 days for completion.</p>
            <p><a className="text-link" href="/support">Privacy, deletion, export, and support requests</a></p>
          </section>
        </div>

        <section className="policy-note">
          <p className="label">Pilot support</p>
          <h2>Contact and response</h2>
          <p>Contact <a className="text-link" href="mailto:userprofile1011@gmail.com">userprofile1011@gmail.com</a> for support. The primary owner aims to acknowledge requests within 24 hours and escalate technical incidents to the Application maintainer.</p>
          <p>StudyTrack does not collect screenshots, keystrokes, messages, or hidden activity telemetry. Pilot monitoring is limited to authentication failures, application/server errors, route latency, build/deployment failures, and failed external requests.</p>
        </section>

        <Link className="button" href="/">Back to StudyTrack</Link>
      </article>
    </main>
  );
}
