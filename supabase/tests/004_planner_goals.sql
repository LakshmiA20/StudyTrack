begin;

select plan(80);

select has_table('public', 'study_goals', 'study_goals exists');
select has_table('public', 'study_tasks', 'study_tasks exists');
select has_table('public', 'study_goal_revisions', 'study_goal_revisions exists');
select has_table('public', 'study_task_idempotency', 'study_task_idempotency exists');
select has_index('public', 'study_goals_user_period', 'goal period index exists');
select has_index('public', 'study_tasks_user_due', 'task due index exists');
select has_function('public', 'upsert_study_goal', array['text', 'date', 'integer'], 'goal RPC exists');
select has_function('public', 'create_study_task', array['text', 'text', 'text', 'uuid', 'text', 'integer', 'timestamp with time zone', 'text'], 'idempotent task RPC exists');
select has_function('public', 'update_study_task', array['uuid', 'text', 'text', 'uuid', 'text', 'integer', 'timestamp with time zone', 'text', 'text'], 'update task RPC exists');
select has_function('public', 'set_study_task_status', array['uuid', 'text'], 'status RPC exists');
select has_function('public', 'delete_study_task', array['uuid'], 'delete task RPC exists');
select ok((select relrowsecurity from pg_class where oid = 'public.study_goals'::regclass), 'goal RLS is enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.study_tasks'::regclass), 'task RLS is enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.study_goal_revisions'::regclass), 'revision RLS is enabled');
select ok(has_table_privilege('authenticated', 'public.study_goals', 'SELECT'), 'authenticated can read goals');
select ok(has_table_privilege('authenticated', 'public.study_tasks', 'SELECT'), 'authenticated can read tasks');
select ok(has_table_privilege('authenticated', 'public.study_goal_revisions', 'SELECT'), 'authenticated can read own revisions');
select ok(
  not exists (
    select 1
    from pg_class c
    cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) privilege
    where c.oid = 'public.study_goals'::regclass
      and privilege.grantee = 0
      and privilege.privilege_type = 'INSERT'
  ),
  'PUBLIC cannot insert goals directly'
);
select ok(not has_table_privilege('anon', 'public.study_goals', 'INSERT'), 'anon cannot insert goals directly');
select ok(not has_table_privilege('authenticated', 'public.study_goals', 'INSERT'), 'authenticated cannot insert goals directly');
select ok(not has_table_privilege('authenticated', 'public.study_goals', 'UPDATE'), 'authenticated cannot update goals directly');
select ok(not has_table_privilege('authenticated', 'public.study_goals', 'DELETE'), 'authenticated cannot delete goals directly');
select ok(not has_table_privilege('authenticated', 'public.study_tasks', 'INSERT'), 'authenticated cannot insert tasks directly');
select ok(not has_table_privilege('authenticated', 'public.study_tasks', 'UPDATE'), 'authenticated cannot update tasks directly');
select ok(not has_table_privilege('authenticated', 'public.study_tasks', 'DELETE'), 'authenticated cannot delete tasks directly');
select ok(not has_function_privilege('anon', 'public.create_study_task(text,text,text,uuid,text,integer,timestamptz,text)', 'EXECUTE'), 'anon cannot execute task creation');
select ok(has_function_privilege('authenticated', 'public.create_study_task(text,text,text,uuid,text,integer,timestamptz,text)', 'EXECUTE'), 'authenticated can execute task creation');
select ok(
  not exists (
    select 1
    from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) privilege
    where p.oid = 'public.create_study_task(text,text,text,uuid,text,integer,timestamptz,text)'::regprocedure
      and privilege.grantee = 0
      and privilege.privilege_type = 'EXECUTE'
  ),
  'PUBLIC cannot execute task creation'
);

create temporary table planner_test_ids (
  user_one uuid not null,
  user_two uuid not null,
  subject_one uuid not null,
  subject_two uuid not null
) on commit drop;

do $$
declare
  v_user_one uuid := gen_random_uuid();
  v_user_two uuid := gen_random_uuid();
  v_subject_one uuid := gen_random_uuid();
  v_subject_two uuid := gen_random_uuid();
  v_now timestamptz := clock_timestamp();
begin
  insert into auth.users (
    id, aud, role, email, encrypted_password,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (v_user_one, 'authenticated', 'authenticated', 'studytrack-pgtap-planner-one-' || replace(v_user_one::text, '-', '') || '@example.invalid', '', '{"provider":"email"}'::jsonb, '{}'::jsonb, v_now, v_now),
    (v_user_two, 'authenticated', 'authenticated', 'studytrack-pgtap-planner-two-' || replace(v_user_two::text, '-', '') || '@example.invalid', '', '{"provider":"email"}'::jsonb, '{}'::jsonb, v_now, v_now);

  update public.profiles set timezone = 'America/New_York' where id = v_user_one;
  insert into public.subjects(id, user_id, name, normalized_name)
  values
    (v_subject_one, v_user_one, 'Calculus', 'calculus'),
    (v_subject_two, v_user_two, 'Physics', 'physics');
  insert into planner_test_ids values (v_user_one, v_user_two, v_subject_one, v_subject_two);
end;
$$;

select ok(exists (select 1 from planner_test_ids), 'isolated planner identities were prepared');
select set_config('studytrack.planner_user_one', (select user_one::text from planner_test_ids), true);
select set_config('studytrack.planner_user_two', (select user_two::text from planner_test_ids), true);
select set_config('studytrack.planner_subject_one', (select subject_one::text from planner_test_ids), true);
select set_config('studytrack.planner_subject_two', (select subject_two::text from planner_test_ids), true);
select set_config('studytrack.planner_today', ((clock_timestamp() at time zone 'America/New_York')::date)::text, true);
select set_config('studytrack.planner_week', date_trunc('week', current_setting('studytrack.planner_today')::date::timestamp)::date::text, true);

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', current_setting('studytrack.planner_user_one'))::text, true);

select set_config('studytrack.goal_daily', public.upsert_study_goal('daily', current_setting('studytrack.planner_today')::date, 300)::text, true);
select ok((current_setting('studytrack.goal_daily')::jsonb ? 'userId') and current_setting('studytrack.goal_daily')::jsonb->>'periodType' = 'daily', 'daily goal returns the camelCase contract');
select ok(exists (select 1 from public.study_goals where user_id = current_setting('studytrack.planner_user_one')::uuid and period_type = 'daily' and period_start = current_setting('studytrack.planner_today')::date and target_minutes = 300), 'daily goal is stored for the authenticated owner');
select set_config('studytrack.goal_weekly', public.upsert_study_goal('weekly', current_setting('studytrack.planner_week')::date, 1200)::text, true);
select ok(current_setting('studytrack.goal_weekly')::jsonb->>'periodType' = 'weekly', 'weekly goal creation succeeds');
select throws_ok($$select public.upsert_study_goal('daily', current_setting('studytrack.planner_today')::date + 1, 300)$$, 'P0001', 'GOAL_PERIOD_NOT_CURRENT', 'invalid daily boundary is rejected');
select throws_ok($$select public.upsert_study_goal('weekly', current_setting('studytrack.planner_week')::date + 1, 1200)$$, 'P0001', 'GOAL_PERIOD_NOT_CURRENT', 'invalid weekly boundary is rejected');
select throws_ok($$select public.upsert_study_goal(null, current_setting('studytrack.planner_today')::date, 300)$$, 'P0001', 'INVALID_INPUT', 'null goal period is rejected');
select throws_ok($$select public.upsert_study_goal('daily', current_setting('studytrack.planner_today')::date, 0)$$, 'P0001', 'INVALID_INPUT', 'invalid goal duration is rejected');
select ok(public.is_supported_timezone('America/New_York') and not public.is_supported_timezone('Not/A_Timezone'), 'timezone validation accepts supported and rejects unsupported identifiers');

select set_config('studytrack.goal_daily_updated', public.upsert_study_goal('daily', current_setting('studytrack.planner_today')::date, 360)::text, true);
select ok(current_setting('studytrack.goal_daily_updated')::jsonb->>'targetMinutes' = '360', 'updating the current goal succeeds');
select ok((select count(*) = 1 and max(previous_target_minutes) = 300 and max(new_target_minutes) = 360 and bool_and(user_id = current_setting('studytrack.planner_user_one')::uuid) from public.study_goal_revisions), 'goal target history is preserved with owner and values');
select throws_ok($$select public.upsert_study_goal('daily', current_setting('studytrack.planner_today')::date - 1, 400)$$, 'P0001', 'GOAL_PERIOD_NOT_CURRENT', 'historical goal modification is rejected');
select public.upsert_study_goal('daily', current_setting('studytrack.planner_today')::date, 360);
select ok((select count(*) = 1 from public.study_goals where user_id = current_setting('studytrack.planner_user_one')::uuid and period_type = 'daily' and period_start = current_setting('studytrack.planner_today')::date), 'duplicate goal requests do not create duplicate rows');
select public.update_profile(null, 'Asia/Kolkata', 300);
select ok(exists (select 1 from public.study_goals where user_id = current_setting('studytrack.planner_user_one')::uuid and period_type = 'daily' and period_start = current_setting('studytrack.planner_today')::date and target_minutes = 360), 'changing profile timezone does not rewrite existing goal period history');
select public.update_profile(null, 'America/New_York', 300);

select set_config('studytrack.task_one', public.create_study_task('planner-task-key-0000001', 'Read chapter', 'Notes', current_setting('studytrack.planner_subject_one')::uuid, 'Limits', 45, null, 'high')::text, true);
select ok((current_setting('studytrack.task_one')::jsonb ? 'userId') and not (current_setting('studytrack.task_one')::jsonb ? 'user_id') and current_setting('studytrack.task_one')::jsonb->>'title' = 'Read chapter', 'task creation returns the camelCase contract');
select ok((select count(*) = 1 from public.study_tasks where id = (current_setting('studytrack.task_one')::jsonb->>'id')::uuid and user_id = current_setting('studytrack.planner_user_one')::uuid and subject_id = current_setting('studytrack.planner_subject_one')::uuid), 'task is stored for the authenticated owner');
select set_config('studytrack.task_retry', public.create_study_task('planner-task-key-0000001', 'Read chapter', 'Notes', current_setting('studytrack.planner_subject_one')::uuid, 'Limits', 45, null, 'high')::text, true);
select ok(
  current_setting('studytrack.task_retry')::jsonb->>'id'
    = current_setting('studytrack.task_one')::jsonb->>'id'
  and current_setting('studytrack.task_retry')::jsonb->>'replayed' = 'true'
  and current_setting('studytrack.task_retry')::jsonb->>'taskDeleted' = 'false',
  'identical task retries return the original task with replay metadata'
);
select throws_ok($$select public.create_study_task('planner-task-key-0000001', 'Different task', null, null, null, 30, null, 'medium')$$, 'P0001', 'IDEMPOTENCY_KEY_REUSED', 'reusing a task key with a different payload is rejected');
select throws_ok($$select public.create_study_task(null, 'Invalid key', null, null, null, 30, null, 'medium')$$, 'P0001', 'INVALID_IDEMPOTENCY_KEY', 'null task idempotency key is rejected');
select throws_ok($$select public.create_study_task('short', 'Invalid key', null, null, null, 30, null, 'medium')$$, 'P0001', 'INVALID_IDEMPOTENCY_KEY', 'short task idempotency key is rejected');
select throws_ok($$select public.create_study_task('planner-task-key-0000002', 'Invalid priority', null, null, null, 30, null, null)$$, 'P0001', 'INVALID_INPUT', 'null task priority is rejected');
select throws_ok($$select public.create_study_task('planner-task-key-0000003', '   ', null, null, null, 30, null, 'medium')$$, 'P0001', 'INVALID_INPUT', 'empty task title is rejected');
select throws_ok($$select public.create_study_task('planner-task-key-0000004', 'Long description', repeat('x', 2001), null, null, 30, null, 'medium')$$, 'P0001', 'INVALID_INPUT', 'long task description is rejected');
select throws_ok($$select public.create_study_task('planner-task-key-0000005', 'Long topic', null, null, repeat('x', 201), 30, null, 'medium')$$, 'P0001', 'INVALID_INPUT', 'long task topic is rejected');
select throws_ok($$select public.create_study_task('planner-task-key-0000006', 'Infinite due date', null, null, null, 30, 'infinity'::timestamptz, 'medium')$$, 'P0001', 'INVALID_INPUT', 'non-finite due date is rejected');

select set_config('studytrack.task_updated', public.update_study_task((current_setting('studytrack.task_one')::jsonb->>'id')::uuid, 'Read chapter 2', 'Updated notes', current_setting('studytrack.planner_subject_one')::uuid, 'Limits', 50, null, 'medium', 'in_progress')::text, true);
select ok(current_setting('studytrack.task_updated')::jsonb->>'status' = 'in_progress' and current_setting('studytrack.task_updated')::jsonb->>'title' = 'Read chapter 2', 'task update succeeds with the response contract');
select set_config('studytrack.task_completed', public.set_study_task_status((current_setting('studytrack.task_one')::jsonb->>'id')::uuid, 'completed')::text, true);
select ok(current_setting('studytrack.task_completed')::jsonb->>'status' = 'completed' and current_setting('studytrack.task_completed')::jsonb->>'completedAt' is not null, 'task completion records a completion timestamp');
select set_config('studytrack.task_reopened', public.set_study_task_status((current_setting('studytrack.task_one')::jsonb->>'id')::uuid, 'pending')::text, true);
select ok(current_setting('studytrack.task_reopened')::jsonb->>'status' = 'pending' and current_setting('studytrack.task_reopened')::jsonb->>'completedAt' is null, 'completed task can be reopened');
select throws_ok($$select public.update_study_task((current_setting('studytrack.task_one')::jsonb->>'id')::uuid, 'Invalid status', null, null, null, 30, null, 'medium', null)$$, 'P0001', 'INVALID_INPUT', 'null task status is rejected');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', current_setting('studytrack.planner_user_two'))::text, true);
select ok(not exists (select 1 from public.study_goals where user_id = current_setting('studytrack.planner_user_one')::uuid), 'goal rows are isolated between users');
select ok(not exists (select 1 from public.study_goal_revisions where user_id = current_setting('studytrack.planner_user_one')::uuid), 'goal revisions are isolated between users');
select ok(not exists (select 1 from public.study_tasks where id = (current_setting('studytrack.task_one')::jsonb->>'id')::uuid), 'task rows are isolated between users');
select throws_ok($$select public.create_study_task('planner-task-key-0000007', 'Wrong subject', null, current_setting('studytrack.planner_subject_one')::uuid, null, 30, null, 'medium')$$, 'P0001', 'SUBJECT_NOT_FOUND', 'cross-user subject references are rejected');
select throws_ok($$select public.update_study_task((current_setting('studytrack.task_one')::jsonb->>'id')::uuid, 'Cross-user update', null, null, null, 30, null, 'medium', 'pending')$$, 'P0001', 'TASK_NOT_FOUND', 'cross-user task updates are rejected');
select set_config('studytrack.task_two', public.create_study_task('planner-task-key-0000001', 'Other user task', null, current_setting('studytrack.planner_subject_two')::uuid, null, 30, null, 'medium')::text, true);
select ok((current_setting('studytrack.task_two')::jsonb->>'userId') = current_setting('studytrack.planner_user_two') and (current_setting('studytrack.task_two')::jsonb->>'id') <> (current_setting('studytrack.task_one')::jsonb->>'id'), 'the same idempotency key is isolated per authenticated user');
select set_config('request.jwt.claims', jsonb_build_object('role', 'anon', 'sub', current_setting('studytrack.planner_user_one'))::text, true);
reset role;
set local role anon;
select throws_ok($$select * from public.study_tasks$$, '42501', 'permission denied for table study_tasks', 'anonymous planner reads are denied');
select throws_ok($$select * from public.study_goals$$, '42501', 'permission denied for table study_goals', 'anonymous goal reads are denied');
select throws_ok($$select * from public.study_goal_revisions$$, '42501', 'permission denied for table study_goal_revisions', 'anonymous revision reads are denied');
select throws_ok($$select public.create_study_task('planner-task-key-0000008', 'Anonymous task', null, null, null, 30, null, 'medium')$$, '42501', 'permission denied for function create_study_task', 'anonymous planner RPC execution is denied');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', current_setting('studytrack.planner_user_one'))::text, true);
select throws_ok($$select public.create_study_task('planner-task-key-0000009', '   ', null, null, null, 30, null, 'medium')$$, 'P0001', 'INVALID_INPUT', 'failed task validation does not create an idempotency record');
select set_config('studytrack.task_after_failed_attempt', public.create_study_task('planner-task-key-0000009', 'Successful retry', null, null, null, 30, null, 'medium')::text, true);
select ok((current_setting('studytrack.task_after_failed_attempt')::jsonb->>'title') = 'Successful retry', 'a failed task attempt can retry successfully with the same key');
reset role;
create function public.planner_test_fail_task_insert()
returns trigger
language plpgsql
as $$
begin
  raise exception using message = 'PLANNER_TEST_ROLLBACK';
end;
$$;
create trigger planner_test_fail_task_insert
before insert on public.study_tasks
for each row execute function public.planner_test_fail_task_insert();
set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', current_setting('studytrack.planner_user_one'))::text, true);
select throws_ok($$select public.create_study_task('planner-task-key-0000010', 'Rollback task', null, null, null, 30, null, 'medium')$$, 'P0001', 'PLANNER_TEST_ROLLBACK', 'a failed task transaction raises and rolls back');
reset role;
drop trigger planner_test_fail_task_insert on public.study_tasks;
drop function public.planner_test_fail_task_insert();
set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', current_setting('studytrack.planner_user_one'))::text, true);
select set_config(
  'studytrack.task_after_rollback',
  public.create_study_task(
    'planner-task-key-0000010',
    'Rollback task',
    null,
    null,
    null,
    30,
    null,
    'medium'
  )::text,
  true
);
select ok(
  current_setting('studytrack.task_after_rollback')::jsonb->>'title' = 'Rollback task'
  and exists (
    select 1
    from public.study_tasks
    where id = (current_setting('studytrack.task_after_rollback')::jsonb->>'id')::uuid
  ),
  'a rolled-back task can be created successfully on retry'
);

select throws_ok($$insert into public.study_goals(user_id, period_type, period_start, target_minutes) values (current_setting('studytrack.planner_user_one')::uuid, 'daily', current_setting('studytrack.planner_today')::date, 10)$$, '42501', 'permission denied for table study_goals', 'direct goal insert is denied');
select throws_ok($$update public.study_goals set target_minutes = 10 where user_id = current_setting('studytrack.planner_user_one')::uuid$$, '42501', 'permission denied for table study_goals', 'direct goal update is denied');
select throws_ok($$delete from public.study_goals where user_id = current_setting('studytrack.planner_user_one')::uuid$$, '42501', 'permission denied for table study_goals', 'direct goal delete is denied');
select throws_ok($$insert into public.study_tasks(user_id, title, estimated_minutes, priority, status) values (current_setting('studytrack.planner_user_one')::uuid, 'Direct task', 30, 'medium', 'pending')$$, '42501', 'permission denied for table study_tasks', 'direct task insert is denied');
select throws_ok($$update public.study_tasks set title = 'Direct task' where user_id = current_setting('studytrack.planner_user_one')::uuid$$, '42501', 'permission denied for table study_tasks', 'direct task update is denied');
select throws_ok($$delete from public.study_tasks where user_id = current_setting('studytrack.planner_user_one')::uuid$$, '42501', 'permission denied for table study_tasks', 'direct task delete is denied');

select set_config('studytrack.task_deleted', public.delete_study_task((current_setting('studytrack.task_one')::jsonb->>'id')::uuid)::text, true);

select ok(
  (current_setting('studytrack.task_deleted')::jsonb->>'deleted')::boolean
  and current_setting('studytrack.task_deleted')::jsonb->'task'->>'id'
    = current_setting('studytrack.task_one')::jsonb->>'id',
  'task deletion succeeds and returns the deleted task'
);
select set_config('studytrack.task_delete_retry', public.delete_study_task((current_setting('studytrack.task_one')::jsonb->>'id')::uuid)::text, true);
select ok((current_setting('studytrack.task_delete_retry')::jsonb->>'deleted')::boolean = false and current_setting('studytrack.task_delete_retry')::jsonb->'task' is null, 'task deletion retry is predictable and non-destructive');
select set_config(
  'studytrack.task_replay_after_delete',
  public.create_study_task(
    'planner-task-key-0000001',
    'Read chapter',
    'Notes',
    current_setting('studytrack.planner_subject_one')::uuid,
    'Limits',
    45,
    null,
    'high'
  )::text,
  true
);
select ok(
  (current_setting('studytrack.task_replay_after_delete')::jsonb->>'taskDeleted')::boolean
  and (current_setting('studytrack.task_replay_after_delete')::jsonb->>'replayed')::boolean
  and not exists (
    select 1
    from public.study_tasks
    where id = (current_setting('studytrack.task_one')::jsonb->>'id')::uuid
  ),
  'replaying after deletion preserves the snapshot without recreating the task'
);
select * from finish();
rollback;
