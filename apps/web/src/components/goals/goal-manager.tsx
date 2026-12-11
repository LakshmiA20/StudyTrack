"use client";

import { useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/browser";
import { currentGoalStart, type Goal, type GoalRevision, upsertGoal } from "../../services/goal.service";

function duration(minutes: number): string { return minutes >= 60 ? Math.floor(minutes / 60) + "h " + Math.round(minutes % 60) + "m" : Math.round(minutes) + "m"; }
function GoalCard({ label, goal, completedMinutes, period, timeZone, onSaved }: { label: string; goal: Goal | null; completedMinutes: number; period: "day" | "week"; timeZone: string; onSaved: (goal: Goal) => void }) {
  const client = useMemo(() => createClient(), []);
  const [target, setTarget] = useState(goal?.targetMinutes.toString() ?? "");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function save() {
    const minutes = Number(target);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) { setMessage("Enter a target between 1 and 10,080 minutes."); return; }
    setPending(true); setMessage(null);
    try { onSaved(await upsertGoal(client, { periodType: period === "day" ? "daily" : "weekly", periodStart: currentGoalStart(timeZone, period), targetMinutes: minutes })); setMessage("Saved for the current period."); } catch (error) { setMessage(error instanceof Error ? error.message : "Goal could not be saved"); } finally { setPending(false); }
  }
  const targetMinutes = goal?.targetMinutes ?? 0;
  const remaining = Math.max(0, targetMinutes - completedMinutes);
  const percent = targetMinutes ? Math.min(100, Math.round((completedMinutes / targetMinutes) * 100)) : 0;
  return <article className="goal-card"><div className="section-heading"><div><p className="label">{label}</p><h2>{goal ? percent + "% complete" : "Set a target"}</h2></div><span className="metric-value">{goal ? duration(completedMinutes) : "-"}</span></div>{goal ? <><div className="progress-track"><span style={{ width: percent + "%" }} /></div><p className="muted">{remaining ? duration(remaining) + " remaining" : "Target reached"} of {duration(targetMinutes)}.</p></> : <p className="muted">No target is configured for this period yet.</p>}<div className="goal-edit"><label className="field"><span>Target minutes</span><input type="number" min="1" max="10080" value={target} onChange={(event) => setTarget(event.target.value)} /></label><button className="button" type="button" onClick={() => void save()} disabled={pending}>{pending ? "Saving..." : goal ? "Update target" : "Set target"}</button></div>{message ? <p className="form-hint">{message}</p> : null}</article>;
}

export default function GoalManager({ daily, weekly, dailyCompleted, weeklyCompleted, timeZone, history, revisions }: { daily: Goal | null; weekly: Goal | null; dailyCompleted: number; weeklyCompleted: number; timeZone: string; history: Goal[]; revisions: GoalRevision[] }) {
  const [dailyGoal, setDailyGoal] = useState(daily);
  const [weeklyGoal, setWeeklyGoal] = useState(weekly);
  return <div className="content-stack"><div className="goal-grid"><GoalCard label="Today" goal={dailyGoal} completedMinutes={dailyCompleted} period="day" timeZone={timeZone} onSaved={setDailyGoal} /><GoalCard label="This week" goal={weeklyGoal} completedMinutes={weeklyCompleted} period="week" timeZone={timeZone} onSaved={setWeeklyGoal} /></div><section className="panel"><div className="section-heading"><div><p className="label">History</p><h2>Past targets</h2></div><span className="muted">{history.length} periods</span></div>{history.length === 0 ? <p className="muted">Historical targets will appear after a period is saved.</p> : <div className="content-stack">{history.map((goal) => <div className="history-row" key={goal.id}><span>{goal.periodType === "daily" ? "Daily" : "Weekly"} · {goal.periodStart}</span><strong>{duration(goal.targetMinutes)}</strong></div>)}{revisions.length ? <p className="muted">{revisions.length} target revision{revisions.length === 1 ? "" : "s"} recorded.</p> : null}</div>}</section></div>;
}

