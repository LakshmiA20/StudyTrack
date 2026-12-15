"use client";

import { useState } from "react";

type RequestType = "Support" | "Account deletion" | "Data export";

export default function SupportForm() {
  const [requestType, setRequestType] = useState<RequestType>("Support");
  const [route, setRoute] = useState("");
  const [details, setDetails] = useState("");

  function openEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const browser = typeof navigator === "undefined" ? "Unknown" : navigator.userAgent;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const subject = encodeURIComponent(`StudyTrack pilot ${requestType.toLowerCase()} request`);
    const body = encodeURIComponent([
      `Request type: ${requestType}`,
      `Route: ${route || "Not provided"}`,
      `Timezone: ${timezone}`,
      `Browser/device: ${browser}`,
      "",
      "Details:",
      details.trim() || "No details provided.",
      "",
      "Do not include passwords, access tokens, service-role keys, or session cookies."
    ].join("\n"));
    window.location.href = `mailto:userprofile1011@gmail.com?subject=${subject}&body=${body}`;
  }

  return (
    <form className="support-form" onSubmit={openEmail}>
      <label className="field">
        <span>Request type</span>
        <select value={requestType} onChange={(event) => setRequestType(event.target.value as RequestType)}>
          <option>Support</option>
          <option>Account deletion</option>
          <option>Data export</option>
        </select>
      </label>
      <label className="field">
        <span>Route or feature</span>
        <input value={route} onChange={(event) => setRoute(event.target.value)} placeholder="/session or planner" />
      </label>
      <label className="field field-wide">
        <span>Details</span>
        <textarea value={details} onChange={(event) => setDetails(event.target.value)} rows={6} required placeholder="Describe the issue or request. Redact credentials and private tokens." />
      </label>
      <button className="button" type="submit">Open email request</button>
    </form>
  );
}
