import type { Metadata } from "next";
import Link from "next/link";
import SupportForm from "./support-form";

export const metadata: Metadata = {
  title: "Pilot support",
  description: "Request support, account deletion, or a CSV data export."
};

export default function SupportPage() {
  return (
    <main className="policy-page">
      <header className="policy-header">
        <Link className="landing-brand" href="/">
          <span className="landing-brand-mark" aria-hidden="true">S</span>
          <span>StudyTrack</span>
        </Link>
        <Link className="text-link" href="/privacy">Privacy overview</Link>
      </header>
      <article className="policy-content">
        <p className="landing-kicker">Private pilot</p>
        <h1>Support and account requests.</h1>
        <p className="policy-lede">
          This form prepares an email in your own mail application. StudyTrack does not receive or store the text until you choose to send it.
        </p>
        <div className="policy-grid">
          <section className="policy-card policy-card-mint">
            <p className="label">Support</p>
            <h2>Report a problem</h2>
            <p>Include the route, approximate timestamp, browser/device, expected behavior, observed behavior, and redacted error text.</p>
          </section>
          <section className="policy-card policy-card-lavender">
            <p className="label">Account requests</p>
            <h2>Deletion or export</h2>
            <p>Deletion requests are completed within 30 days. CSV export requests are completed within 7 days. Both are manual processes until self-service capabilities are deployed.</p>
          </section>
        </div>
        <section className="policy-note">
          <p className="label">Response target</p>
          <h2>Within 24 hours</h2>
          <p>The Pilot project owner provides primary support. Technical escalation is handled by the Application maintainer. Never include passwords, access tokens, service-role keys, or session cookies.</p>
        </section>
        <SupportForm />
      </article>
    </main>
  );
}
