"use client";

import type { Segment, Session } from "@studytrack/shared";
import { useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/browser";
import {
  endSession,
  pauseSession,
  resumeSession,
  startSession,
  type LifecycleResult
} from "../../services/session.service";
import type { Subject } from "../../services/subject.service";
import type { Location } from "../../services/location.service";
import { useLifecycleAction } from "../../hooks/use-lifecycle-action";
import { useSessionTimer } from "../../hooks/use-session-timer";

type OpenSession = { session: Session; segments: Segment[] };

type SessionWorkspaceProps = {
  initialSession: OpenSession | null;
  subjects: Subject[];
  locations: Location[];
  timeZone: string;
};

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder].map((value) => String(value).padStart(2, "0")).join(":");
}

function formatStart(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function mergeLifecycleResult(current: OpenSession | null, result: LifecycleResult): OpenSession {
  const segments = new Map((current?.segments ?? []).map((segment) => [segment.id, segment]));
  result.affectedSegments.forEach((segment) => segments.set(segment.id, segment));
  return {
    session: result.session,
    segments: [...segments.values()].sort((left, right) => Date.parse(left.startedAt) - Date.parse(right.startedAt))
  };
}

export default function SessionWorkspace({ initialSession, subjects, locations, timeZone }: SessionWorkspaceProps) {
  const client = useMemo(() => createClient(), []);
  const [openSession, setOpenSession] = useState<OpenSession | null>(initialSession);
  const [completedSession, setCompletedSession] = useState<OpenSession | null>(null);
  const [subjectId, setSubjectId] = useState(subjects.find((subject) => !subject.isArchived)?.id ?? "");
  const [locationId, setLocationId] = useState("");
  const [topic, setTopic] = useState("");
  const [resumeTopic, setResumeTopic] = useState("");
  const [rating, setRating] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const action = useLifecycleAction();
  const timer = useSessionTimer(openSession?.segments ?? null);
  const activeSubjectId = openSession?.segments.find((segment) => segment.segmentType === "focus" && segment.subjectId)?.subjectId ?? subjectId;
  const selectedSubject = subjects.find((subject) => subject.id === activeSubjectId);
  const currentLocation = locations.find((location) => location.id === openSession?.session.locationId);

  async function runStart() {
    if (!subjectId) {
      setFormError("Choose a subject before starting.");
      return;
    }
    setFormError(null);
    try {
      const result = await action.run("start", (idempotencyKey) => startSession(client, {
        idempotencyKey,
        subjectId,
        topic: topic.trim() || null,
        locationId: locationId || null
      }));
      if (result) setOpenSession((current) => mergeLifecycleResult(current, result));
    } catch {
      // The action hook preserves the idempotency key for the visible retry.
    }
  }

  async function runPause() {
    if (!openSession || openSession.session.status !== "active") return;
    if (!rating) {
      setFormError("Choose a focus rating before pausing.");
      return;
    }
    setFormError(null);
    const focusRating = Number(rating) as 1 | 2 | 3 | 4 | 5;
    const pauseNotes = notes.trim() || null;
    try {
      const result = await action.run("pause", (idempotencyKey) => pauseSession(client, {
        idempotencyKey,
        sessionId: openSession.session.id,
        focusRating,
        notes: pauseNotes
      }));
      if (result) setOpenSession((current) => mergeLifecycleResult(current, result));
    } catch {
      // Preserve the submitted payload and key for retry.
    }
  }

  async function runResume() {
    if (!openSession || openSession.session.status !== "paused") return;
    setFormError(null);
    const nextTopic = resumeTopic.trim() || null;
    try {
      const result = await action.run("resume", (idempotencyKey) => resumeSession(client, {
        idempotencyKey,
        sessionId: openSession.session.id,
        topic: nextTopic
      }));
      if (result) setOpenSession((current) => mergeLifecycleResult(current, result));
    } catch {
      // Preserve the submitted payload and key for retry.
    }
  }

  async function runEnd() {
    if (!openSession) return;
    setFormError(null);
    const endNotes = notes.trim() || null;
    try {
      const result = await action.run("end", (idempotencyKey) => endSession(client, {
        idempotencyKey,
        sessionId: openSession.session.id,
        notes: endNotes
      }));
      if (result) {
        const finished = mergeLifecycleResult(openSession, result);
        setCompletedSession(finished);
        setOpenSession(null);
      }
    } catch {
      // Preserve the session and key for retry.
    }
  }

  const error = formError ?? action.error;

  return (
    <div className="session-workspace">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {action.isPending ? "Saving session change." : openSession ? `${openSession.session.status === "active" ? "Focus" : "Break"} session in progress.` : completedSession ? "Session complete." : "Session ready to start."}
      </p>
      <section className="session-hero">
        <div>
          <p className="label">{openSession ? (openSession.session.status === "active" ? "Focus in progress" : "Break in progress") : "Session workspace"}</p>
          <h2>{openSession ? (selectedSubject?.name ?? "Current session") : completedSession ? "Session complete" : "Nothing is running."}</h2>
          <p className="muted">
            {openSession ? `Started ${formatStart(openSession.session.startedAt, timeZone)}${currentLocation ? ` at ${currentLocation.name}` : ""}.` : completedSession ? `Ended ${formatStart(completedSession.session.endedAt ?? completedSession.session.startedAt, timeZone)}` : "Choose a subject and begin a timestamp-backed focus block."}
          </p>
        </div>
        <div className="session-clock" aria-live="polite">
          <span>{formatDuration(openSession ? timer.focusSeconds : completedSession ? timer.focusSeconds : 0)}</span>
          <small>focus time</small>
        </div>
      </section>

      {!openSession && !completedSession ? (
        <section className="session-card">
          <div className="form-grid">
            <label className="field">
              <span>Subject</span>
              <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} disabled={action.isPending}>
                <option value="">Choose a subject</option>
                {subjects.filter((subject) => !subject.isArchived).map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Topic <em>optional</em></span>
              <input value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={200} disabled={action.isPending} placeholder="What are you working on?" />
            </label>
            <label className="field">
              <span>Location <em>optional</em></span>
              <select value={locationId} onChange={(event) => setLocationId(event.target.value)} disabled={action.isPending}>
                <option value="">No location</option>
                {locations.filter((location) => !location.isArchived).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
              </select>
            </label>
          </div>
          {subjects.length === 0 ? <p className="form-hint">No subjects are available yet. <a className="text-link" href="/settings">Add a subject in Settings</a> before starting.</p> : null}
          <button className="button" type="button" onClick={runStart} disabled={action.isPending || subjects.filter((subject) => !subject.isArchived).length === 0}>Start focus</button>
        </section>
      ) : null}

      {openSession ? (
        <section className="session-card session-controls">
          <div className="status-row"><span className={`status-pill status-${openSession.session.status}`}>{openSession.session.status}</span><span className="muted">Session elapsed time is separate from focus time.</span></div>
          {openSession.session.status === "active" ? (
            <div className="pause-fields">
              <label className="field">
                <span>Focus rating</span>
                <select value={rating} onChange={(event) => setRating(event.target.value)} disabled={action.isPending}>
                  <option value="">Choose 1–5</option>
                  {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} — {value === 1 ? "low" : value === 5 ? "strong" : "steady"}</option>)}
                </select>
              </label>
              <label className="field field-wide"><span>Pause note <em>optional</em></span><input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} disabled={action.isPending} placeholder="What should you remember?" /></label>
            </div>
          ) : (
            <label className="field"><span>Next topic <em>optional</em></span><input value={resumeTopic} onChange={(event) => setResumeTopic(event.target.value)} maxLength={200} disabled={action.isPending} placeholder="Keep the previous topic or change it" /></label>
          )}
          <div className="action-row" aria-busy={action.isPending}>
            {openSession.session.status === "active" ? <button className="button button-secondary" type="button" onClick={runPause} disabled={action.isPending}>{action.isPending ? "Saving…" : "Pause and rate"}</button> : <button className="button" type="button" onClick={runResume} disabled={action.isPending}>{action.isPending ? "Saving…" : "Resume focus"}</button>}
            <button className="button button-danger" type="button" onClick={runEnd} disabled={action.isPending}>{action.isPending ? "Saving…" : "End session"}</button>
          </div>
        </section>
      ) : null}

      {completedSession ? <section className="session-card completion-card"><p className="label">Completed</p><h3>Your session is recorded.</h3><p className="muted">Final focus time: {formatDuration(completedSession.segments.filter((segment) => segment.segmentType === "focus" && segment.endedAt).reduce((total, segment) => total + Math.max(0, Date.parse(segment.endedAt ?? "") - Date.parse(segment.startedAt)), 0) / 1000)}</p><button className="button" type="button" onClick={() => setCompletedSession(null)}>Start another session</button></section> : null}
      {error ? <div className="inline-error" role="alert"><span>{error}</span>{action.hasRetry ? <button className="quiet-button" type="button" onClick={() => void action.retry().catch(() => undefined)}>Retry same request</button> : null}</div> : null}
    </div>
  );
}
