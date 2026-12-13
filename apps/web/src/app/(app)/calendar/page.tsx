import CalendarBoard from "../../../components/calendar/calendar-board";
import { createClient } from "../../../lib/supabase/server";
import { getProfile } from "../../../services/profile.service";
import { listSubjects } from "../../../services/subject.service";
import { listTasks } from "../../../services/task.service";

export default async function CalendarPage() {
  const client = await createClient();
  const [tasks, subjects, profile] = await Promise.all([listTasks(client), listSubjects(client), getProfile(client)]);
  return <div className="content-stack"><CalendarBoard tasks={tasks} subjects={subjects} timeZone={profile.timezone} /></div>;
}
