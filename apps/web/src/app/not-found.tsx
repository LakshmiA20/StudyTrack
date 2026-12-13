import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell">
      <p className="eyebrow">StudyTrack</p>
      <h1>That page is off the study plan.</h1>
      <p className="lede">The address does not match a StudyTrack page. Return to the start and choose where to go next.</p>
      <Link className="button" href="/">Back to StudyTrack</Link>
    </main>
  );
}
