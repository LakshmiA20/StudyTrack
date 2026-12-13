"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="shell">
      <p className="eyebrow">StudyTrack</p>
      <h1>Something interrupted the workspace.</h1>
      <p className="lede">Your saved data was not intentionally changed. Try again, or return to the start if the problem continues.</p>
      <div className="action-row">
        <button className="button" type="button" onClick={reset}>Try again</button>
        <Link className="button button-secondary" href="/">Return home</Link>
      </div>
    </main>
  );
}
