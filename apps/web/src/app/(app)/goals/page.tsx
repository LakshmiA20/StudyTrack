import GoalManager from "../../../components/goals/goal-manager";
import { createClient } from "../../../lib/supabase/server";
import { getAnalytics } from "../../../services/analytics.service";
import { getCurrentGoals, listGoals, listGoalRevisions } from "../../../services/goal.service";
import { getProfile } from "../../../services/profile.service";
import { getTodayFocusSeconds } from "../../../services/dashboard.service";
import { PageHeader } from "../../../components/layout/page-header";

export default async function GoalsPage() {
  const client = await createClient();
  const profile = await getProfile(client);
  const [goals, historicalGoals, revisions, dailyCompleted, weeklyAnalytics] = await Promise.all([getCurrentGoals(client, profile.timezone), listGoals(client), listGoalRevisions(client), getTodayFocusSeconds(client, profile.timezone), getAnalytics(client, profile.timezone, profile.dailyGoalMinutes, "week")]);
  return <div className="content-stack"><PageHeader eyebrow="Goals" title="Make progress visible." description="Targets are stored per calendar period, so changing today&apos;s target never rewrites historical progress." /><GoalManager daily={goals.daily} weekly={goals.weekly} dailyCompleted={dailyCompleted / 60} weeklyCompleted={weeklyAnalytics.goal.focusedMinutes} timeZone={profile.timezone} history={historicalGoals} revisions={revisions} /></div>;
}

