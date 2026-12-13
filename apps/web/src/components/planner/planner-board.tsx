"use client";

import { useMemo, useRef, useState } from "react";
import { utcToZonedDateTimeInput, zonedDateTimeToUtc } from "@studytrack/shared";
import { createClient } from "../../lib/supabase/browser";
import type { Subject } from "../../services/subject.service";
import { createTask, deleteTask, prepareTaskCreateAttempt, setTaskStatus, updateTask, type StudyTask, type TaskCreateAttempt, type TaskPriority, type TaskStatus } from "../../services/task.service";

type FormState = { title: string; description: string; subjectId: string; topic: string; estimatedMinutes: string; dueAt: string; priority: TaskPriority };
const blank: FormState = { title: "", description: "", subjectId: "", topic: "", estimatedMinutes: "30", dueAt: "", priority: "medium" };
function displayDue(value: string | null, timeZone: string): string { return value ? new Intl.DateTimeFormat("en", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "No deadline"; }
function formFromTask(task: StudyTask, timeZone: string): FormState { return { title: task.title, description: task.description ?? "", subjectId: task.subjectId ?? "", topic: task.topic ?? "", estimatedMinutes: String(task.estimatedMinutes), dueAt: task.dueAt ? utcToZonedDateTimeInput(task.dueAt, timeZone) : "", priority: task.priority }; }

export default function PlannerBoard({ initialTasks, subjects, timeZone }: { initialTasks: StudyTask[]; subjects: Subject[]; timeZone: string }) {
  const client = useMemo(() => createClient(), []);
  const [tasks, setTasks] = useState(initialTasks);
  const [form, setForm] = useState<FormState>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"" | TaskStatus>("");
  const [filterPriority, setFilterPriority] = useState<"" | TaskPriority>("");
  const [filterSubject, setFilterSubject] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);
  const createAttemptRef = useRef<TaskCreateAttempt | null>(null);
  const visible = tasks.filter((task) => (!filterStatus || task.status === filterStatus) && (!filterPriority || task.priority === filterPriority) && (!filterSubject || task.subjectId === filterSubject));
  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) { if (!editingId && createAttemptRef.current) createAttemptRef.current = null; setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(null);
    try {
      const input = { title: form.title, description: form.description || null, subjectId: form.subjectId || null, topic: form.topic || null, estimatedMinutes: Number(form.estimatedMinutes), dueAt: form.dueAt ? zonedDateTimeToUtc(form.dueAt, timeZone) : null, priority: form.priority };
      const saved = editingId ? await updateTask(client, { ...input, taskId: editingId }) : await (async () => {
        const attempt = prepareTaskCreateAttempt(createAttemptRef.current, input, () => crypto.randomUUID());
        createAttemptRef.current = attempt;
        const result = await createTask(client, { ...input, idempotencyKey: attempt.idempotencyKey });
        if (result.taskDeleted) { setError("The original task was already deleted. Submit again to create a new task."); createAttemptRef.current = null; return null; }
        return result.task;
      })();
      if (!saved) return;
      setTasks((current) =>
        editingId
          ? current.map((task) => (task.id === saved.id ? saved : task))
          : [saved, ...current.filter((task) => task.id !== saved.id)],
      );
       setForm(blank); setEditingId(null); createAttemptRef.current = null;
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Task could not be saved"); } finally { setPending(false); }
  }
  async function changeStatus(task: StudyTask, next: TaskStatus) {
    if (actionTaskId) return;
    setActionTaskId(task.id);
    setError(null);
    try {
      const saved = await setTaskStatus(client, task.id, next);
      setTasks((current) => current.map((item) => item.id === saved.id ? saved : item));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Task status could not be updated");
    } finally {
      setActionTaskId(null);
    }
  }
  async function remove(task: StudyTask) {
    if (actionTaskId || !window.confirm("Delete this task permanently?")) return;
    setActionTaskId(task.id);
    setError(null);
    try {
      await deleteTask(client, task.id);
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Task could not be deleted");
    } finally {
      setActionTaskId(null);
    }
  }
  return <div className="content-stack">
    <section className="planner-form-card"><div><p className="label">{editingId ? "Edit task" : "New task"}</p><h2>{editingId ? "Refine the plan." : "Plan your next block."}</h2></div>
      <form className="planner-form" onSubmit={submit}><label className="field"><span>Title</span><input required maxLength={200} value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="Read chapter 4" disabled={pending} /></label><label className="field"><span>Subject</span><select value={form.subjectId} onChange={(event) => updateField("subjectId", event.target.value)} disabled={pending}><option value="">No subject</option>{subjects.filter((subject) => !subject.isArchived).map((subject) => <option value={subject.id} key={subject.id}>{subject.name}</option>)}</select></label><label className="field"><span>Estimated minutes</span><input required type="number" min="1" max="1440" value={form.estimatedMinutes} onChange={(event) => updateField("estimatedMinutes", event.target.value)} disabled={pending} /></label><label className="field"><span>Due date and time</span><input type="datetime-local" value={form.dueAt} onChange={(event) => updateField("dueAt", event.target.value)} disabled={pending} /></label><label className="field"><span>Priority</span><select value={form.priority} onChange={(event) => updateField("priority", event.target.value as TaskPriority)} disabled={pending}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><label className="field field-wide"><span>Description <em>optional</em></span><textarea value={form.description} onChange={(event) => updateField("description", event.target.value)} maxLength={2000} rows={2} disabled={pending} /></label><div className="action-row"><button className="button" type="submit" disabled={pending}>{pending ? "Saving..." : editingId ? "Save task" : "Add task"}</button>{editingId ? <button className="button button-secondary" type="button" onClick={() => { createAttemptRef.current = null; setEditingId(null); setForm(blank); }}>Cancel</button> : null}</div></form>{error ? <div className="inline-error" role="alert">{error}</div> : null}</section>
    <section className="planner-list"><div className="planner-filters"><label>Status<select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value as "" | TaskStatus)}><option value="">All statuses</option><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label><label>Priority<select value={filterPriority} onChange={(event) => setFilterPriority(event.target.value as "" | TaskPriority)}><option value="">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label><label>Subject<select value={filterSubject} onChange={(event) => setFilterSubject(event.target.value)}><option value="">All subjects</option>{subjects.map((subject) => <option value={subject.id} key={subject.id}>{subject.name}</option>)}</select></label>{filterStatus || filterPriority || filterSubject ? <button className="quiet-button" type="button" onClick={() => { setFilterStatus(""); setFilterPriority(""); setFilterSubject(""); }}>Clear filters</button> : null}</div>{visible.length ? visible.map((task) => { const overdue = task.dueAt && Date.parse(task.dueAt) < Date.now() && task.status !== "completed"; const taskPending = actionTaskId === task.id; const taskSubject = subjects.find((subject) => subject.id === task.subjectId); return <article className={"task-card " + (overdue ? "task-overdue" : "")} key={task.id}><div className="task-main"><div className="task-heading"><span className={"priority-dot priority-" + task.priority} /><h3>{task.title}</h3>{taskSubject ? <span className="task-subject"><i className="task-subject-dot" style={{ background: taskSubject.color ?? "var(--accent)" }} />{taskSubject.name}</span> : null}<span className="status-pill">{task.status.replace("_", " ")}</span></div>{task.description ? <p className="muted">{task.description}</p> : null}<p className="task-meta">{task.estimatedMinutes}m planned - {displayDue(task.dueAt, timeZone)}{overdue ? " - overdue" : ""}</p></div><div className="task-actions">{task.status !== "completed" ? <button className="quiet-button" type="button" disabled={taskPending} onClick={() => void changeStatus(task, task.status === "pending" ? "in_progress" : "completed")}>{taskPending ? "Saving…" : task.status === "pending" ? "Start" : "Complete"}</button> : <button className="quiet-button" type="button" disabled={taskPending} onClick={() => void changeStatus(task, "pending")}>{taskPending ? "Saving…" : "Reopen"}</button>}<button className="quiet-button" type="button" disabled={Boolean(actionTaskId)} onClick={() => { createAttemptRef.current = null; setEditingId(task.id); setForm(formFromTask(task, timeZone)); }}>Edit</button><button className="quiet-button danger-link" type="button" disabled={Boolean(actionTaskId)} onClick={() => void remove(task)}>{taskPending ? "Deleting…" : "Delete"}</button></div></article>; }) : <div className="empty-panel"><p className="empty-title">No tasks match these filters.</p><p className="muted">Create a task above to turn intention into a plan.</p></div>}</section>
  </div>;
}

