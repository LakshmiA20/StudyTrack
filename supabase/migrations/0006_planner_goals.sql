create table public.study_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_type text not null check (period_type in ('daily', 'weekly')),
  period_start date not null,
  target_minutes integer not null check (target_minutes > 0 and target_minutes <= 10080),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, period_type, period_start)
);

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid,
  title text not null check (length(btrim(title)) between 1 and 200),
  description text,
  topic text,
  estimated_minutes integer not null check (estimated_minutes > 0 and estimated_minutes <= 1440),
  due_at timestamptz,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (id, user_id),
  foreign key (subject_id, user_id) references public.subjects(id, user_id),
  check ((status = 'completed' and completed_at is not null) or (status in ('pending', 'in_progress') and completed_at is null))
);

create index study_goals_user_period on public.study_goals(user_id, period_type, period_start desc);
create index study_tasks_user_due on public.study_tasks(user_id, due_at, status);
create index study_tasks_user_subject on public.study_tasks(user_id, subject_id, status);

alter table public.study_goals enable row level security;
alter table public.study_tasks enable row level security;
create policy study_goals_select_own on public.study_goals for select using (user_id = auth.uid());
create policy study_tasks_select_own on public.study_tasks for select using (user_id = auth.uid());
revoke insert, update, delete on public.study_goals, public.study_tasks from anon, authenticated;
grant select on public.study_goals, public.study_tasks to authenticated;

create or replace function public.upsert_study_goal(
  p_period_type text,
  p_period_start date,
  p_target_minutes integer
) returns jsonb
language plpgsql security definer set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_goal public.study_goals;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_period_type not in ('daily', 'weekly') or p_period_start is null or p_target_minutes is null or p_target_minutes <= 0 or p_target_minutes > 10080 then
    raise exception using message = 'INVALID_INPUT';
  end if;
  insert into public.study_goals(user_id, period_type, period_start, target_minutes)
  values (v_user, p_period_type, p_period_start, p_target_minutes)
  on conflict (user_id, period_type, period_start) do update set target_minutes = excluded.target_minutes, updated_at = now()
  returning * into v_goal;
  return jsonb_build_object('id', v_goal.id, 'userId', v_goal.user_id, 'periodType', v_goal.period_type, 'periodStart', v_goal.period_start, 'targetMinutes', v_goal.target_minutes, 'createdAt', v_goal.created_at, 'updatedAt', v_goal.updated_at);
end;
$$;

create or replace function public.create_study_task(
  p_title text,
  p_description text default null,
  p_subject_id uuid default null,
  p_topic text default null,
  p_estimated_minutes integer default 30,
  p_due_at timestamptz default null,
  p_priority text default 'medium'
) returns jsonb
language plpgsql security definer set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_task public.study_tasks;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if nullif(btrim(p_title), '') is null or length(btrim(p_title)) > 200 or p_estimated_minutes is null or p_estimated_minutes <= 0 or p_estimated_minutes > 1440 or p_priority not in ('low', 'medium', 'high') then raise exception using message = 'INVALID_INPUT'; end if;
  if p_subject_id is not null and not exists (select 1 from public.subjects where id = p_subject_id and user_id = v_user and not is_archived) then raise exception using message = 'SUBJECT_NOT_FOUND'; end if;
  insert into public.study_tasks(user_id, title, description, subject_id, topic, estimated_minutes, due_at, priority)
  values (v_user, btrim(p_title), nullif(btrim(p_description), ''), p_subject_id, nullif(btrim(p_topic), ''), p_estimated_minutes, p_due_at, p_priority)
  returning * into v_task;
  return to_jsonb(v_task);
end;
$$;

create or replace function public.update_study_task(
  p_task_id uuid,
  p_title text,
  p_description text default null,
  p_subject_id uuid default null,
  p_topic text default null,
  p_estimated_minutes integer default 30,
  p_due_at timestamptz default null,
  p_priority text default 'medium',
  p_status text default 'pending'
) returns jsonb
language plpgsql security definer set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_task public.study_tasks;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if not exists (select 1 from public.study_tasks where id = p_task_id and user_id = v_user) then raise exception using message = 'TASK_NOT_FOUND'; end if;
  if nullif(btrim(p_title), '') is null or length(btrim(p_title)) > 200 or p_estimated_minutes is null or p_estimated_minutes <= 0 or p_estimated_minutes > 1440 or p_priority not in ('low', 'medium', 'high') or p_status not in ('pending', 'in_progress', 'completed') then raise exception using message = 'INVALID_INPUT'; end if;
  if p_subject_id is not null and not exists (select 1 from public.subjects where id = p_subject_id and user_id = v_user and not is_archived) then raise exception using message = 'SUBJECT_NOT_FOUND'; end if;
  update public.study_tasks set title = btrim(p_title), description = nullif(btrim(p_description), ''), subject_id = p_subject_id, topic = nullif(btrim(p_topic), ''), estimated_minutes = p_estimated_minutes, due_at = p_due_at, priority = p_priority, status = p_status, completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else null end, updated_at = now() where id = p_task_id and user_id = v_user returning * into v_task;
  return to_jsonb(v_task);
end;
$$;

create or replace function public.set_study_task_status(p_task_id uuid, p_status text)
returns jsonb
language plpgsql security definer set search_path = public, pg_catalog
as $$
declare v_task public.study_tasks;
begin
  if auth.uid() is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_status not in ('pending', 'in_progress', 'completed') then raise exception using message = 'INVALID_INPUT'; end if;
  update public.study_tasks set status = p_status, completed_at = case when p_status = 'completed' then coalesce(completed_at, now()) else null end, updated_at = now() where id = p_task_id and user_id = auth.uid() returning * into v_task;
  if not found then raise exception using message = 'TASK_NOT_FOUND'; end if;
  return to_jsonb(v_task);
end;
$$;

create or replace function public.delete_study_task(p_task_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_catalog
as $$
declare v_task public.study_tasks;
begin
  if auth.uid() is null then raise exception using message = 'UNAUTHORIZED'; end if;
  delete from public.study_tasks where id = p_task_id and user_id = auth.uid() returning * into v_task;
  if not found then raise exception using message = 'TASK_NOT_FOUND'; end if;
  return to_jsonb(v_task);
end;
$$;

revoke all on function public.upsert_study_goal(text, date, integer), public.create_study_task(text, text, uuid, text, integer, timestamptz, text), public.update_study_task(uuid, text, text, uuid, text, integer, timestamptz, text, text), public.set_study_task_status(uuid, text), public.delete_study_task(uuid) from public, anon, authenticated;
grant execute on function public.upsert_study_goal(text, date, integer), public.create_study_task(text, text, uuid, text, integer, timestamptz, text), public.update_study_task(uuid, text, text, uuid, text, integer, timestamptz, text, text), public.set_study_task_status(uuid, text), public.delete_study_task(uuid) to authenticated;
