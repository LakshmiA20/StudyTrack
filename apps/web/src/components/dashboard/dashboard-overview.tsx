import Link from "next/link";
import type { Session } from "@studytrack/shared";
import { PageHeader } from "../layout/page-header";
import type { AnalyticsPoint } from "../../services/analytics.service";
import type { Subject } from "../../services/subject.service";
import type { StudyTask } from "../../services/task.service";
import type { Location } from "../../services/location.service";
import CalendarPreview from "./calendar-preview";

type DashboardOverviewProps = {
  todayFocusSeconds: number;
  openSession: { session: Session; segments: { subjectId: string | null }[] } | null;
  recentSessions: Session[];
  subjects: Subject[];
  locations: Location[];
  dailyGoalMinutes: number;
  timeZone: string;
  plannedTasks: StudyTask[];
  weeklyGoalMinutes: number | null;
  weeklyCompletedMinutes: number;
  weeklyTrend: AnalyticsPoint[];
  subjectDistribution: { subjectId: string; subjectName: string; focusMinutes: number }[];
};

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function formatDate(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function DashboardOverview({ todayFocusSeconds, openSession, recentSessions, subjects, locations, dailyGoalMinutes, timeZone, plannedTasks, weeklyGoalMinutes, weeklyCompletedMinutes, weeklyTrend, subjectDistribution }: DashboardOverviewProps) {
  const subjectId = openSession?.segments.find((segment) => segment.subjectId)?.subjectId;
  const currentSubject = subjects.find((subject) => subject.id === subjectId);
  const currentLocation = locations.find((location) => location.id === openSession?.session.locationId);
  const goalSeconds = dailyGoalMinutes * 60;
  const maxWeeklyFocus = Math.max(1, ...weeklyTrend.map((point) => point.focusMinutes));

  return (
    <div className="content-stack">
      <PageHeader eyebrow="Dashboard" title="Make today count." description="A clear view of your study rhythm, grounded in the time you actually record." action={<Link className="button" href="/session">Open session</Link>} />
      <section className="dashboard-grid" aria-label="Study overview">
        <article className="feature-panel"><div><p className="label">Current session</p><h2>{openSession ? `${openSession.session.status === "active" ? "Focusing on" : "Taking a break"} ${currentSubject?.name ?? "your study"}` : "Ready when you are."}</h2><p className="muted">{openSession ? `Started ${formatDate(openSession.session.startedAt, timeZone)}${currentLocation ? ` at ${currentLocation.name}` : ""}.` : "Start with a subject and an optional topic. Your timer follows authoritative timestamps."}</p></div><Link className="text-link" href="/session">{openSession ? "Return to session" : "Start a focused block"} <span aria-hidden="true">-&gt;</span></Link></article>
        <article className="metric-panel"><p className="label">Today</p><p className="metric-placeholder">{formatDuration(todayFocusSeconds)}</p><p className="muted">Focus time in your profile timezone, including an active block.</p></article>
        <article className="metric-panel"><p className="label">Daily goal</p><p className="metric-placeholder">{goalSeconds > 0 ? `${Math.min(100, Math.round((todayFocusSeconds / goalSeconds) * 100))}%` : "-"}</p><p className="muted">{goalSeconds > 0 ? `${formatDuration(todayFocusSeconds)} of ${formatDuration(goalSeconds)}.` : "No daily goal is configured."}</p></article>
      </section>
      <section className="section-block"><div className="section-heading"><div><p className="label">Your record</p><h2>Recent sessions</h2></div><Link className="text-link" href="/history">View history</Link></div>{recentSessions.length ? <div className="session-list">{recentSessions.map((session) => { const locationName = locations.find((location) => location.id === session.locationId)?.name; return <article className="session-list-item" key={session.id}><div><strong>{session.status === "completed" ? "Completed session" : `${session.status[0].toUpperCase()}${session.status.slice(1)} session`}</strong><p className="muted">{formatDate(session.startedAt, timeZone)}{locationName ? ` - ${locationName}` : ""}</p></div><span className="status-pill">{session.status}</span></article>; })}</div> : <div className="empty-panel"><p className="empty-title">Your first session will set the baseline.</p><p className="muted">StudyTrack keeps focus time, break time, and total session time distinct.</p></div>}</section>
      <section className="dashboard-columns">
        <article className="empty-panel"><div className="section-heading"><div><p className="label">Planner</p><h2>Today&apos;s plan</h2></div><Link className="text-link" href="/planner">Open planner</Link></div>{plannedTasks.length ? plannedTasks.slice(0, 4).map((task) => <div className="dashboard-task" key={task.id}><span className={`priority-dot priority-${task.priority}`} /><span>{task.title}</span><strong>{task.estimatedMinutes}m</strong></div>) : <p className="muted">No open tasks. Add one to plan your next focus block.</p>}</article>
        <article className="empty-panel"><p className="label">Weekly goal</p><h2>{weeklyGoalMinutes ? `${Math.min(100, Math.round(weeklyCompletedMinutes / weeklyGoalMinutes * 100))}% complete` : "Set a weekly target"}</h2><p className="muted">{weeklyGoalMinutes ? `${formatDuration(weeklyCompletedMinutes * 60)} of ${formatDuration(weeklyGoalMinutes)} planned focus.` : "Goals preserve each period&apos;s historical target."}</p><Link className="text-link" href="/goals">Manage goals</Link></article>
        <article className="empty-panel dashboard-rhythm"><div className="section-heading"><div><p className="label">Weekly rhythm</p><h2>Focus by day</h2></div><Link className="text-link" href="/analytics?range=week">Details</Link></div><div className="dashboard-rhythm-bars" aria-label="Weekly closed focus by day">{weeklyTrend.map((point) => <div className="dashboard-rhythm-day" key={point.date}><span className="dashboard-rhythm-track"><i style={{ height: `${Math.min(100, Math.max(4, point.focusMinutes / maxWeeklyFocus * 100))}%` }} /></span><small>{point.date.slice(5)}</small></div>)}</div><p className="muted">Closed focus minutes in your profile timezone.</p></article>
        <article className="empty-panel"><div className="section-heading"><div><p className="label">Subject mix</p><h2>Where focus went</h2></div><Link className="text-link" href="/analytics?range=week">Details</Link></div>{subjectDistribution.length ? subjectDistribution.slice(0, 4).map((item) => <div className="dashboard-task" key={item.subjectId}><span className="subject-swatch" style={{ background: subjects.find((subject) => subject.id === item.subjectId)?.color ?? "var(--accent)" }} /><span>{item.subjectName}</span><strong>{formatDuration(item.focusMinutes * 60)}</strong></div>) : <p className="muted">No subject focus recorded this week.</p>}</article>
        <CalendarPreview tasks={plannedTasks} timeZone={timeZone} />
      </section>
    </div>
  );
}
