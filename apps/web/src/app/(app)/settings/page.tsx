import SubjectManager from "../../../components/settings/subject-manager";
import LocationManager from "../../../components/settings/location-manager";
import ProfileManager from "../../../components/settings/profile-manager";
import { PageHeader } from "../../../components/layout/page-header";
import { createClient } from "../../../lib/supabase/server";
import { listSubjects } from "../../../services/subject.service";
import { listLocations } from "../../../services/location.service";
import { getProfile } from "../../../services/profile.service";

export default async function SettingsPage() {
  const client = await createClient();
  const [profile, subjects, locations] = await Promise.all([getProfile(client), listSubjects(client), listLocations(client)]);
  return <div className="content-stack"><PageHeader eyebrow="Settings" title="Make it yours." description="Tune your study day and set up the subjects that make your study record meaningful." /><ProfileManager profile={profile} /><SubjectManager subjects={subjects} /><LocationManager locations={locations} /></div>;
}
