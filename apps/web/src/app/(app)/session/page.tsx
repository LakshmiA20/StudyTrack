import SessionWorkspace from "../../../components/session/session-workspace";
import { createClient } from "../../../lib/supabase/server";
import { getProfile } from "../../../services/profile.service";
import { getOpenSession } from "../../../services/session.service";
import { listSubjects } from "../../../services/subject.service";
import { listLocations } from "../../../services/location.service";

export default async function SessionPage() {
  const client = await createClient();
  const [initialSession, subjects, locations, profile] = await Promise.all([
    getOpenSession(client), listSubjects(client), listLocations(client), getProfile(client)
  ]);
  return (
    <div className="content-stack">
      <SessionWorkspace initialSession={initialSession} subjects={subjects} locations={locations} timeZone={profile.timezone} />
    </div>
  );
}
