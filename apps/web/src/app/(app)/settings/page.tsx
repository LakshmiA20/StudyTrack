import SubjectManager from "../../../components/settings/subject-manager";
import { PageHeader } from "../../../components/layout/page-header";
import { createClient } from "../../../lib/supabase/server";
import { listSubjects } from "../../../services/subject.service";

export default async function SettingsPage() {
  const subjects = await listSubjects(await createClient());
  return <div className="content-stack"><PageHeader eyebrow="Settings" title="Make it yours." description="Set up the subjects that make your study record meaningful." /><SubjectManager subjects={subjects} /></div>;
}
