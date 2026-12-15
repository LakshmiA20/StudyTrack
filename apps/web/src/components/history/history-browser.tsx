"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { createClient } from "../../lib/supabase/browser";
import { useLifecycleAction } from "../../hooks/use-lifecycle-action";
import { deleteSession } from "../../services/session.service";
import type { HistoryItem, HistoryPage } from "../../services/history.service";
import type { Subject } from "../../services/subject.service";
import type { Location } from "../../services/location.service";

function clock(value: number): string { return `${Math.floor(value / 60)}m ${Math.round(value % 60)}s`; }
function dateLabel(value: string, timeZone: string): string { return new Intl.DateTimeFormat("en", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(value)); }

export default function HistoryBrowser({ history, subjects, locations, timeZone, selectedId, filters }: { history: HistoryPage; subjects: Subject[]; locations: Location[]; timeZone: string; selectedId?: string; filters: { start?: string; end?: string; subject?: string; location?: string; search?: string; status?: string } }) {
  const router = useRouter();
  const client = useMemo(() => createClient(), []);
  const action = useLifecycleAction();
  const selected = history.items.find((item) => item.session.id === selectedId);
  async function remove(item: HistoryItem) {
    if (!window.confirm("Delete this session permanently? This cannot be undone.")) return;
    try { await action.run("delete", (idempotencyKey) => deleteSession(client, { idempotencyKey, sessionId: item.session.id })); router.refresh(); } catch { /* the visible error keeps the retry available */ }
  }
  return <div className="content-stack">
    <div className="history-toolbar"><form className="history-filters"><label>Search topic or note<input type="search" name="search" defaultValue={filters.search ?? ""} placeholder="e.g. derivatives" /></label><label>From<input type="date" name="start" defaultValue={filters.start ?? ""} /></label><label>To<input type="date" name="end" defaultValue={filters.end ?? ""} /></label><label>Subject<select name="subject" defaultValue={filters.subject ?? ""}><option value="">All subjects</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label>Location<select name="location" defaultValue={filters.location ?? ""}><option value="">All locations</option>{locations.filter((location) => !location.isArchived).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label><label>Status<select name="status" defaultValue={filters.status ?? ""}><option value="">All statuses</option><option value="completed">Completed</option><option value="active">Active</option><option value="paused">Paused</option></select></label><button className="button" type="submit">Filter</button>{Object.values(filters).some(Boolean) ? <Link className="text-link" href="/history">Clear filters</Link> : null}</form></div>
    {action.error ? <div className="inline-error" role="alert">{action.error}{action.hasRetry ? <button className="quiet-button" type="button" onClick={() => void action.retry().catch(() => undefined)}>Retry</button> : null}</div> : null}
    {selected ? <section className="history-detail"><div className="section-heading"><div><p className="label">Session detail</p><h2>{dateLabel(selected.session.startedAt, timeZone)}</h2></div><Link className="text-link" href="/history">Close detail</Link></div><div className="detail-summary"><span>{clock(selected.focusMinutes * 60)} focus</span><span>{clock(selected.breakMinutes * 60)} break</span>{selected.locationName ? <span>{selected.locationName}</span> : null}<span className="status-pill">{selected.session.status}</span></div><div className="timeline">{selected.segments.map((segment) => <article className="timeline-item" key={segment.id}><span className={`timeline-marker timeline-${segment.segmentType}`} /><div><strong>{segment.segmentType === "focus" ? "Focus" : "Break"}</strong><p className="muted">{dateLabel(segment.startedAt, timeZone)}{segment.endedAt ? ` - ${dateLabel(segment.endedAt, timeZone)}` : " - open"}</p>{segment.topic ? <p>Topic: {segment.topic}</p> : null}{segment.focusRating ? <p>Rating: {segment.focusRating}/5</p> : null}{segment.notes ? <p>Note: {segment.notes}</p> : null}</div></article>)}</div><button className="button button-danger" type="button" disabled={action.isPending} onClick={() => void remove(selected)}>{action.isPending ? "Deleting…" : "Delete session"}</button></section> : null}
    <section className="history-list"><div className="section-heading"><div><p className="label">Study record</p><h2>{history.total} session{history.total === 1 ? "" : "s"}</h2></div></div>{history.items.length ? history.items.map((item) => <article className="history-item" key={item.session.id}><div><strong>{dateLabel(item.session.startedAt, timeZone)}</strong><p className="muted">{item.focusMinutes.toFixed(0)}m focus{item.locationName ? ` - ${item.locationName}` : ""}</p></div><div className="history-actions"><span className="status-pill">{item.session.status}</span><Link className="text-link" href={`/history?session=${item.session.id}`}>Details</Link></div></article>) : <div className="empty-panel"><p className="empty-title">No sessions match these filters.</p><p className="muted">Try widening the date range or start a new session.</p></div>}</section>
  </div>;
}
