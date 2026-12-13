import Link from "next/link";
import { localDateKey } from "@studytrack/shared";
import type { StudyTask } from "../../services/task.service";

export default function CalendarPreview({ tasks, timeZone }: { tasks: StudyTask[]; timeZone: string }) {
  const today = localDateKey(new Date(), timeZone);
  const upcoming = tasks.filter((task) => task.dueAt && task.status !== "completed" && localDateKey(new Date(task.dueAt), timeZone) >= today).sort((a, b) => Date.parse(a.dueAt as string) - Date.parse(b.dueAt as string)).slice(0, 4);
  return <article className="dashboard-calendar"><div className="section-heading"><div><p className="label">Calendar</p><h2>Next deadlines</h2></div><Link className="text-link" href="/calendar">Open calendar →</Link></div>{upcoming.length ? upcoming.map((task) => <div className="dashboard-task" key={task.id}><span className={`priority-dot priority-${task.priority}`} /><span>{task.title}</span><strong>{new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric" }).format(new Date(task.dueAt as string))}</strong></div>) : <p className="muted">No upcoming deadlines. Add due dates in the planner.</p>}</article>;
}
