import DashboardOverview from "../../../components/dashboard/dashboard-overview";
import { createClient } from "../../../lib/supabase/server";
import { getTodayFocusSeconds } from "../../../services/dashboard.service";
import { getProfile } from "../../../services/profile.service";
import { getOpenSession, getRecentSessions } from "../../../services/session.service";
import { listSubjects } from "../../../services/subject.service";
import { getCurrentGoals } from "../../../services/goal.service";
import { listTasks } from "../../../services/task.service";
import { getAnalytics } from "../../../services/analytics.service";
import { listLocations } from "../../../services/location.service";

export default async function DashboardPage() {
  const client = await createClient();
  const profile = await getProfile(client);
  const [openSession, recentSessions, subjects, locations, todayFocusSeconds, goals, tasks, weeklyAnalytics] = await Promise.all([
    getOpenSession(client), getRecentSessions(client), listSubjects(client), listLocations(client), getTodayFocusSeconds(client, profile.timezone), getCurrentGoals(client, profile.timezone), listTasks(client), getAnalytics(client, profile.timezone, profile.dailyGoalMinutes, "week")
  ]);
  return <DashboardOverview todayFocusSeconds={todayFocusSeconds} openSession={openSession} recentSessions={recentSessions} subjects={subjects} locations={locations} dailyGoalMinutes={goals.daily?.targetMinutes ?? profile.dailyGoalMinutes} timeZone={profile.timezone} plannedTasks={tasks.filter((task) => task.status !== "completed")} weeklyGoalMinutes={goals.weekly?.targetMinutes ?? null} weeklyCompletedMinutes={weeklyAnalytics.goal.focusedMinutes} weeklyTrend={weeklyAnalytics.daily} subjectDistribution={weeklyAnalytics.bySubject} />;
}
