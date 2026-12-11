import SessionWorkspace from "../../../components/session/session-workspace";
import { createClient } from "../../../lib/supabase/server";
import { getProfile } from "../../../services/profile.service";
import { getOpenSession } from "../../../services/session.service";
import { listSubjects } from "../../../services/subject.service";

export default async function SessionPage() {
  const client = await createClient();
  const [initialSession, subjects, profile] = await Promise.all([
    getOpenSession(client), listSubjects(client), getProfile(client)
  ]);
  return (
    <div className="content-stack">
      <SessionWorkspace initialSession={initialSession} subjects={subjects} timeZone={profile.timezone} />
    </div>
  );
}
