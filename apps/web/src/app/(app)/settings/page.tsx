import SubjectManager from "../../../components/settings/subject-manager";
import ProfileManager from "../../../components/settings/profile-manager";
import { PageHeader } from "../../../components/layout/page-header";
import { createClient } from "../../../lib/supabase/server";
import { listSubjects } from "../../../services/subject.service";
import { getProfile } from "../../../services/profile.service";

export default async function SettingsPage() {
  const client = await createClient();
  const [profile, subjects] = await Promise.all([getProfile(client), listSubjects(client)]);
  return <div className="content-stack"><PageHeader eyebrow="Settings" title="Make it yours." description="Tune your study day and set up the subjects that make your study record meaningful." /><ProfileManager profile={profile} /><SubjectManager subjects={subjects} /><section className="settings-card"><p className="label">Locations</p><h2>Keep location context ready.</h2><p className="muted">Location selection is supported by the session contract. Location management will be enabled once the approved location RPC contract is deployed.</p></section></div>;
}
