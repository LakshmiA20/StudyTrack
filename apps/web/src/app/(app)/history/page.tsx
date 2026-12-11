import HistoryBrowser from "../../../components/history/history-browser";
import { createClient } from "../../../lib/supabase/server";
import { listHistory } from "../../../services/history.service";
import { getProfile } from "../../../services/profile.service";
import { listSubjects } from "../../../services/subject.service";

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ start?: string; end?: string; subject?: string; status?: string; session?: string }> }) {
  const params = await searchParams;
  const client = await createClient();
  const profile = await getProfile(client);
  const subjects = await listSubjects(client);
  const status = params.status === "active" || params.status === "paused" || params.status === "completed" ? params.status : undefined;
  const history = await listHistory(client, { startDate: params.start, endDate: params.end, subjectId: params.subject, status, timeZone: profile.timezone });
  return <HistoryBrowser history={history} subjects={subjects} timeZone={profile.timezone} selectedId={params.session} filters={{ start: params.start, end: params.end, subject: params.subject, status: params.status }} />;
}
