import AnalyticsOverview from "../../../components/analytics/analytics-overview";
import { createClient } from "../../../lib/supabase/server";
import { getAnalytics } from "../../../services/analytics.service";
import { getProfile } from "../../../services/profile.service";
import { parseCustomAnalyticsRange, type AnalyticsRange } from "../../../services/analytics-range";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string; start?: string; end?: string }> }) {
  const params = await searchParams;
  const customRange = parseCustomAnalyticsRange(params.start, params.end);
  const selectedRange: AnalyticsRange = customRange ?? (params.range === "week" || params.range === "month" ? params.range : "day");
  const client = await createClient();
  const profile = await getProfile(client);
  const analytics = await getAnalytics(client, profile.timezone, profile.dailyGoalMinutes, selectedRange);
  return <AnalyticsOverview analytics={analytics} selectedRange={selectedRange} />;
}
