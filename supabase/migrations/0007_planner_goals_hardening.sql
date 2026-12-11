/* Planner hardening is a forward-only correction to migration 0006. */

alter table public.study_goals
  add constraint study_goals_id_user_key unique (id, user_id);

alter table public.study_tasks
  add constraint study_tasks_description_length
    check (description is null or length(btrim(description)) <= 2000),
  add constraint study_tasks_topic_length
    check (topic is null or length(btrim(topic)) <= 200),
  add constraint study_tasks_due_at_finite
    check (due_at is null or isfinite(due_at));

create table public.study_goal_revisions (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  period_type text not null check (period_type in ('daily', 'weekly')),
  period_start date not null,
  previous_target_minutes integer not null check (previous_target_minutes > 0 and previous_target_minutes <= 10080),
  new_target_minutes integer not null check (new_target_minutes > 0 and new_target_minutes <= 10080),
  changed_at timestamptz not null default clock_timestamp(),
  changed_by uuid not null references auth.users(id) on delete cascade,
  unique (id, user_id),
  foreign key (goal_id, user_id) references public.study_goals(id, user_id) on delete cascade,
  check (previous_target_minutes <> new_target_minutes),
  check (changed_by = user_id)
);

create index study_goal_revisions_user_period
  on public.study_goal_revisions(user_id, period_type, period_start desc, changed_at desc);

create table public.study_task_idempotency (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (length(btrim(key)) between 16 and 200),
  request_hash text not null,
  task_id uuid,
  response_json jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  task_deleted_at timestamptz,
  primary key (user_id, key),
  check ((task_id is not null and task_deleted_at is null) or (task_id is null and task_deleted_at is not null))
);

alter table public.study_goal_revisions enable row level security;
alter table public.study_task_idempotency enable row level security;

create policy study_goal_revisions_select_own
  on public.study_goal_revisions for select
  using (user_id = auth.uid());

create policy study_task_idempotency_select_none
  on public.study_task_idempotency for select
  using (false);

revoke insert, update, delete on public.study_goals, public.study_tasks, public.study_goal_revisions, public.study_task_idempotency
  from public, anon, authenticated;
revoke all on public.study_task_idempotency from public, anon, authenticated;
grant select on public.study_goals, public.study_tasks, public.study_goal_revisions to authenticated;

create or replace function public.study_goal_json(p_goal public.study_goals)
returns jsonb
language sql
immutable
set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'id', p_goal.id,
    'userId', p_goal.user_id,
    'periodType', p_goal.period_type,
    'periodStart', p_goal.period_start,
    'targetMinutes', p_goal.target_minutes,
    'createdAt', p_goal.created_at,
    'updatedAt', p_goal.updated_at
  );
$$;

create or replace function public.study_task_json(p_task public.study_tasks)
returns jsonb
language sql
immutable
set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'id', p_task.id,
    'userId', p_task.user_id,
    'subjectId', p_task.subject_id,
    'title', p_task.title,
    'description', p_task.description,
    'topic', p_task.topic,
    'estimatedMinutes', p_task.estimated_minutes,
    'dueAt', p_task.due_at,
    'priority', p_task.priority,
    'status', p_task.status,
    'createdAt', p_task.created_at,
    'updatedAt', p_task.updated_at,
    'completedAt', p_task.completed_at
  );
$$;

create or replace function public.upsert_study_goal(
  p_period_type text,
  p_period_start date,
  p_target_minutes integer
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_timezone text;
  v_local_date date;
  v_expected_start date;
  v_goal public.study_goals;
begin
  if v_user is null
   or auth.role() is distinct from 'authenticated' then
  raise exception using message = 'UNAUTHORIZED';
end if;
  if p_period_type is null or p_period_type not in ('daily', 'weekly')
     or p_period_start is null
     or p_target_minutes is null
     or p_target_minutes <= 0
     or p_target_minutes > 10080 then
    raise exception using message = 'INVALID_INPUT';
  end if;

  select p.timezone into v_timezone
  from public.profiles p
  where p.id = v_user
  for update;
  if not found then
    raise exception using message = 'PROFILE_NOT_FOUND';
  end if;
  if v_timezone is null or not public.is_supported_timezone(v_timezone) then
    raise exception using message = 'INVALID_TIMEZONE';
  end if;

  v_local_date := (clock_timestamp() at time zone v_timezone)::date;
  v_expected_start := case
    when p_period_type = 'daily' then v_local_date
    else date_trunc('week', v_local_date::timestamp)::date
  end;
  if p_period_start <> v_expected_start then
    raise exception using message = 'GOAL_PERIOD_NOT_CURRENT';
  end if;

  select g.* into v_goal
  from public.study_goals g
  where g.user_id = v_user
    and g.period_type = p_period_type
    and g.period_start = p_period_start
  for update;

  if found then
    if v_goal.target_minutes <> p_target_minutes then
      insert into public.study_goal_revisions(
        goal_id, user_id, period_type, period_start,
        previous_target_minutes, new_target_minutes, changed_by
      ) values (
        v_goal.id, v_user, v_goal.period_type, v_goal.period_start,
        v_goal.target_minutes, p_target_minutes, v_user
      );
    end if;
    update public.study_goals
    set target_minutes = p_target_minutes,
        updated_at = clock_timestamp()
    where id = v_goal.id and user_id = v_user
    returning * into v_goal;
  else
    insert into public.study_goals(user_id, period_type, period_start, target_minutes)
    values (v_user, p_period_type, p_period_start, p_target_minutes)
    returning * into v_goal;
  end if;

  return public.study_goal_json(v_goal);
end;
$$;

drop function public.create_study_task(text, text, uuid, text, integer, timestamptz, text);

create or replace function public.create_study_task(
  p_idempotency_key text,
  p_title text,
  p_description text default null,
  p_subject_id uuid default null,
  p_topic text default null,
  p_estimated_minutes integer default 30,
  p_due_at timestamptz default null,
  p_priority text default 'medium'
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_key text := nullif(btrim(p_idempotency_key), '');
  v_title text := nullif(btrim(p_title), '');
  v_description text := nullif(btrim(p_description), '');
  v_topic text := nullif(btrim(p_topic), '');
  v_hash text;
  v_previous_hash text;
  v_previous jsonb;
  v_previous_deleted_at timestamptz;
  v_task public.study_tasks;
  v_response jsonb;
begin
  if v_user is null
   or auth.role() is distinct from 'authenticated' then
  raise exception using message = 'UNAUTHORIZED';
end if;
  if v_key is null or length(v_key) not between 16 and 200 then
    raise exception using message = 'INVALID_IDEMPOTENCY_KEY';
  end if;
  if v_title is null or length(v_title) > 200
     or (p_description is not null and length(v_description) > 2000)
     or (p_topic is not null and length(v_topic) > 200)
     or p_estimated_minutes is null
     or p_estimated_minutes <= 0
     or p_estimated_minutes > 1440
     or p_priority is null
     or p_priority not in ('low', 'medium', 'high')
     or (p_due_at is not null and not isfinite(p_due_at)) then
    raise exception using message = 'INVALID_INPUT';
  end if;
  
  v_hash := public.lifecycle_request_hash(
    'create_task',
    jsonb_build_object(
      'title', v_title,
      'description', v_description,
      'subjectId', p_subject_id,
      'topic', v_topic,
      'estimatedMinutes', p_estimated_minutes,
      'dueAt', p_due_at,
      'priority', p_priority
    )
  );
  select i.request_hash, i.response_json, i.task_deleted_at into v_previous_hash, v_previous, v_previous_deleted_at
  from public.study_task_idempotency i
  where i.user_id = v_user and i.key = v_key;
  if found then
    if v_previous_hash <> v_hash then
      raise exception using message = 'IDEMPOTENCY_KEY_REUSED';
    end if;
    if v_previous_deleted_at is not null then
      return v_previous || jsonb_build_object('replayed', true, 'taskDeleted', true);
    end if;
    return v_previous || jsonb_build_object(
  'replayed', true,
  'taskDeleted', false
);
  end if;

  perform public.require_profile_lock(v_user);
  select i.request_hash, i.response_json, i.task_deleted_at into v_previous_hash, v_previous, v_previous_deleted_at
  from public.study_task_idempotency i
  where i.user_id = v_user and i.key = v_key;
  if found then
    if v_previous_hash <> v_hash then
      raise exception using message = 'IDEMPOTENCY_KEY_REUSED';
    end if;
    if v_previous_deleted_at is not null then
      return v_previous || jsonb_build_object('replayed', true, 'taskDeleted', true);
    end if;
    return v_previous || jsonb_build_object(
  'replayed', true,
  'taskDeleted', false
);
  end if;

  if p_subject_id is not null and not exists (
  select 1
  from public.subjects s
  where s.id = p_subject_id
    and s.user_id = v_user
    and not s.is_archived
) then
  raise exception using message = 'SUBJECT_NOT_FOUND';
end if;

  

  insert into public.study_tasks(
    user_id, title, description, subject_id, topic,
    estimated_minutes, due_at, priority
  ) values (
    v_user, v_title, v_description, p_subject_id, v_topic,
    p_estimated_minutes, p_due_at, p_priority
  ) returning * into v_task;
  v_response := public.study_task_json(v_task) || jsonb_build_object('replayed', false, 'taskDeleted', false);
  insert into public.study_task_idempotency(user_id, key, request_hash, task_id, response_json)
  values (v_user, v_key, v_hash, v_task.id, v_response);
  return v_response;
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
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_title text := nullif(btrim(p_title), '');
  v_description text := nullif(btrim(p_description), '');
  v_topic text := nullif(btrim(p_topic), '');
  v_task public.study_tasks;
begin
  if v_user is null
   or auth.role() is distinct from 'authenticated' then
  raise exception using message = 'UNAUTHORIZED';
end if;
  if v_title is null or length(v_title) > 200
     or (p_description is not null and length(v_description) > 2000)
     or (p_topic is not null and length(v_topic) > 200)
     or p_estimated_minutes is null
     or p_estimated_minutes <= 0
     or p_estimated_minutes > 1440
     or p_priority is null
     or p_priority not in ('low', 'medium', 'high')
     or p_status is null
     or p_status not in ('pending', 'in_progress', 'completed')
     or (p_due_at is not null and not isfinite(p_due_at)) then
    raise exception using message = 'INVALID_INPUT';
  end if;

  perform public.require_profile_lock(v_user);
  if not exists (select 1 from public.study_tasks t where t.id = p_task_id and t.user_id = v_user) then
    raise exception using message = 'TASK_NOT_FOUND';
  end if;
  if p_subject_id is not null and not exists (
    select 1 from public.subjects s
    where s.id = p_subject_id and s.user_id = v_user and not s.is_archived
  ) then
    raise exception using message = 'SUBJECT_NOT_FOUND';
  end if;

  update public.study_tasks
  set title = v_title,
      description = v_description,
      subject_id = p_subject_id,
      topic = v_topic,
      estimated_minutes = p_estimated_minutes,
      due_at = p_due_at,
      priority = p_priority,
      status = p_status,
      completed_at = case when p_status = 'completed' then coalesce(completed_at, clock_timestamp()) else null end,
      updated_at = clock_timestamp()
  where id = p_task_id and user_id = v_user
  returning * into v_task;
  return public.study_task_json(v_task);
end;
$$;

create or replace function public.set_study_task_status(p_task_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_task public.study_tasks;
begin
  if v_user is null
   or auth.role() is distinct from 'authenticated' then
  raise exception using message = 'UNAUTHORIZED';
end if;
  if p_status is null or p_status not in ('pending', 'in_progress', 'completed') then
    raise exception using message = 'INVALID_INPUT';
  end if;
  perform public.require_profile_lock(v_user);
  update public.study_tasks
  set status = p_status,
      completed_at = case when p_status = 'completed' then coalesce(completed_at, clock_timestamp()) else null end,
      updated_at = clock_timestamp()
  where id = p_task_id and user_id = v_user
  returning * into v_task;
  if not found then
    raise exception using message = 'TASK_NOT_FOUND';
  end if;
  return public.study_task_json(v_task);
end;
$$;

create or replace function public.delete_study_task(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_task public.study_tasks;
begin
  if v_user is null
   or auth.role() is distinct from 'authenticated' then
  raise exception using message = 'UNAUTHORIZED';
end if;
  perform public.require_profile_lock(v_user);
  delete from public.study_tasks
  where id = p_task_id and user_id = v_user
  returning * into v_task;
  if not found then
    return jsonb_build_object('deleted', false, 'task', null);
  end if;
  update public.study_task_idempotency
  set task_id = null,
      task_deleted_at = clock_timestamp()
  where user_id = v_user and task_id = p_task_id;
  return jsonb_build_object('deleted', true, 'task', public.study_task_json(v_task));
end;
$$;

revoke all on function public.study_goal_json(public.study_goals) from public, anon, authenticated;
revoke all on function public.study_task_json(public.study_tasks) from public, anon, authenticated;
revoke all on function public.upsert_study_goal(text, date, integer) from public, anon, authenticated;
revoke all on function public.create_study_task(text, text, text, uuid, text, integer, timestamptz, text) from public, anon, authenticated;
revoke all on function public.update_study_task(uuid, text, text, uuid, text, integer, timestamptz, text, text) from public, anon, authenticated;
revoke all on function public.set_study_task_status(uuid, text) from public, anon, authenticated;
revoke all on function public.delete_study_task(uuid) from public, anon, authenticated;
grant execute on function public.upsert_study_goal(text, date, integer) to authenticated;
grant execute on function public.create_study_task(text, text, text, uuid, text, integer, timestamptz, text) to authenticated;
grant execute on function public.update_study_task(uuid, text, text, uuid, text, integer, timestamptz, text, text) to authenticated;
grant execute on function public.set_study_task_status(uuid, text) to authenticated;
grant execute on function public.delete_study_task(uuid) to authenticated;
