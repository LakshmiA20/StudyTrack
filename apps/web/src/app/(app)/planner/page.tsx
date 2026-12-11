import PlannerBoard from "../../../components/planner/planner-board";
import { createClient } from "../../../lib/supabase/server";
import { listSubjects } from "../../../services/subject.service";
import { listTasks } from "../../../services/task.service";
import { getProfile } from "../../../services/profile.service";

export default async function PlannerPage() {
  const client = await createClient();
  const [tasks, subjects, profile] = await Promise.all([listTasks(client), listSubjects(client), getProfile(client)]);
  return <div className="content-stack"><div className="page-header"><div><p className="eyebrow">Planner</p><h1>Turn plans into focus.</h1><p className="lede">Keep upcoming study work visible without confusing planned time with tracked focus.</p></div></div><PlannerBoard initialTasks={tasks} subjects={subjects} timeZone={profile.timezone} /></div>;
}
