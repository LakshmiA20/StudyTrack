import PlannerBoard from "../../../components/planner/planner-board";
import { createClient } from "../../../lib/supabase/server";
import { listSubjects } from "../../../services/subject.service";
import { listTasks } from "../../../services/task.service";
import { getProfile } from "../../../services/profile.service";
import { PageHeader } from "../../../components/layout/page-header";

export default async function PlannerPage() {
  const client = await createClient();
  const [tasks, subjects, profile] = await Promise.all([listTasks(client), listSubjects(client), getProfile(client)]);
  return <div className="content-stack"><PageHeader eyebrow="Planner" title="Turn plans into focus." description="Keep upcoming study work visible without confusing planned time with tracked focus." /><PlannerBoard initialTasks={tasks} subjects={subjects} timeZone={profile.timezone} /></div>;
}
