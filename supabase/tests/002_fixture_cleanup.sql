begin;

select plan(25);

select ok(
  to_regprocedure('public.cleanup_studytrack_test_fixtures(uuid[])') is not null,
  'fixture cleanup function exists'
);
select ok(
  has_function_privilege('service_role', 'public.cleanup_studytrack_test_fixtures(uuid[])', 'EXECUTE'),
  'service_role can execute fixture cleanup'
);
select ok(
  not has_function_privilege('anon', 'public.cleanup_studytrack_test_fixtures(uuid[])', 'EXECUTE'),
  'anon cannot execute fixture cleanup'
);
select ok(
  not has_function_privilege('authenticated', 'public.cleanup_studytrack_test_fixtures(uuid[])', 'EXECUTE'),
  'authenticated cannot execute fixture cleanup'
);
select ok(
  not exists (
    select 1
    from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) privilege
    where p.oid = 'public.cleanup_studytrack_test_fixtures(uuid[])'::regprocedure
      and privilege.grantee = 0
      and privilege.privilege_type = 'EXECUTE'
  ),
  'PUBLIC cannot execute fixture cleanup'
);
select ok(
  position('SECURITY DEFINER' in upper(pg_get_functiondef('public.cleanup_studytrack_test_fixtures(uuid[])'::regprocedure))) > 0
    and position('service_role' in pg_get_functiondef('public.cleanup_studytrack_test_fixtures(uuid[])'::regprocedure)) > 0,
  'function is security definer and checks service_role'
);

create temporary table fixture_test_ids (
  dedicated_user_id uuid not null,
  unmarked_user_id uuid not null,
  fixture_subject_id uuid not null,
  mixed_fixture_subject_id uuid not null,
  ordinary_subject_id uuid not null,
  fixture_session_id uuid not null,
  ordinary_session_id uuid not null,
  mixed_session_id uuid not null
) on commit drop;

/*
 * These auth.users rows are test-only identities created inside this test
 * transaction. They are never modified after insertion and disappear on the
 * final rollback. The signup trigger may create matching profiles; those rows
 * roll back with the same transaction.
 */
do $$
declare
  v_dedicated_user uuid := gen_random_uuid();
  v_unmarked_user uuid := gen_random_uuid();
  v_fixture_subject uuid := gen_random_uuid();
  v_mixed_fixture_subject uuid := gen_random_uuid();
  v_ordinary_subject uuid := gen_random_uuid();
  v_fixture_session uuid := gen_random_uuid();
  v_ordinary_session uuid := gen_random_uuid();
  v_mixed_session uuid := gen_random_uuid();
  v_now timestamptz := clock_timestamp();
begin
  insert into auth.users (
    id, aud, role, email, encrypted_password,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  values
    (
      v_dedicated_user,
      'authenticated',
      'authenticated',
      'studytrack-pgtap-dedicated-' || replace(v_dedicated_user::text, '-', '') || '@example.invalid',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"studytrackDedicatedTestUser":true}'::jsonb,
      v_now,
      v_now
    ),
    (
      v_unmarked_user,
      'authenticated',
      'authenticated',
      'studytrack-pgtap-unmarked-' || replace(v_unmarked_user::text, '-', '') || '@example.invalid',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      v_now,
      v_now
    );

  insert into public.subjects(id, user_id, name, normalized_name)
  values
    (
      v_fixture_subject,
      v_dedicated_user,
      '__studytrack_integration__fixture-subject',
      '__studytrack_integration__fixture-subject'
    ),
    (
      v_mixed_fixture_subject,
      v_dedicated_user,
      '__studytrack_integration__mixed-subject',
      '__studytrack_integration__mixed-subject'
    ),
    (
      v_ordinary_subject,
      v_dedicated_user,
      'ordinary-subject',
      'ordinary-subject'
    );

  insert into public.study_sessions(id, user_id, status, started_at, ended_at)
  values
    (v_fixture_session, v_dedicated_user, 'completed', v_now - interval '30 minutes', v_now - interval '5 minutes'),
    (v_ordinary_session, v_dedicated_user, 'completed', v_now - interval '30 minutes', v_now - interval '5 minutes'),
    (v_mixed_session, v_dedicated_user, 'completed', v_now - interval '30 minutes', v_now - interval '5 minutes');

  insert into public.study_segments(
    user_id, session_id, subject_id, segment_type, topic, started_at, ended_at, focus_rating
  )
  values
    (
      v_dedicated_user,
      v_fixture_session,
      v_fixture_subject,
      'focus',
      '__studytrack_integration__fixture-topic',
      v_now - interval '30 minutes',
      v_now - interval '20 minutes',
      4
    ),
    (
      v_dedicated_user,
      v_fixture_session,
      null,
      'break',
      null,
      v_now - interval '20 minutes',
      v_now - interval '15 minutes',
      null
    ),
    (
      v_dedicated_user,
      v_ordinary_session,
      v_ordinary_subject,
      'focus',
      'ordinary-topic',
      v_now - interval '30 minutes',
      v_now - interval '20 minutes',
      3
    ),
    (
      v_dedicated_user,
      v_mixed_session,
      v_mixed_fixture_subject,
      'focus',
      '__studytrack_integration__mixed-topic',
      v_now - interval '30 minutes',
      v_now - interval '20 minutes',
      4
    ),
    (
      v_dedicated_user,
      v_mixed_session,
      v_ordinary_subject,
      'focus',
      'ordinary-topic-in-mixed-session',
      v_now - interval '20 minutes',
      v_now - interval '10 minutes',
      2
    );

  insert into fixture_test_ids
  values (
    v_dedicated_user,
    v_unmarked_user,
    v_fixture_subject,
    v_mixed_fixture_subject,
    v_ordinary_subject,
    v_fixture_session,
    v_ordinary_session,
    v_mixed_session
  );
end;
$$;

select ok(exists (select 1 from fixture_test_ids), 'isolated test identities and fixture data were prepared');

/* Keep role-switched RPC calls independent of temporary-table privileges. */
select set_config(
  'studytrack.fixture_dedicated_user_id',
  (select dedicated_user_id::text from fixture_test_ids),
  true
);
select set_config(
  'studytrack.fixture_unmarked_user_id',
  (select unmarked_user_id::text from fixture_test_ids),
  true
);

/* The JWT claim is JSON; SET LOCAL ROLE controls the real PostgreSQL role. */
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(null::uuid[])$$,
  'P0001',
  'INVALID_FIXTURE_USER_IDS',
  'null user-id array is rejected'
);
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(array[]::uuid[])$$,
  'P0001',
  'INVALID_FIXTURE_USER_IDS',
  'empty user-id array is rejected'
);
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(array['00000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000001'::uuid])$$,
  'P0001',
  'INVALID_FIXTURE_USER_IDS',
  'duplicate user IDs are rejected'
);
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures((select array_agg(gen_random_uuid()) from generate_series(1, 11)))$$,
  'P0001',
  'INVALID_FIXTURE_USER_IDS',
  'oversized user-id arrays are rejected'
);
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(array[current_setting('studytrack.fixture_unmarked_user_id')::uuid])$$,
  'P0001',
  'FIXTURE_USER_NOT_DEDICATED',
  'unmarked users are rejected'
);

/* A real service_role PostgreSQL session with a non-service JWT is rejected. */
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(null::uuid[])$$,
  'P0001',
  'UNAUTHORIZED',
  'runtime JWT-role validation rejects an authenticated claim'
);

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(null::uuid[])$$,
  '42501',
  'permission denied for function cleanup_studytrack_test_fixtures',
  'anon is rejected at runtime by function permissions'
);

reset role;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select public.cleanup_studytrack_test_fixtures(null::uuid[])$$,
  '42501',
  'permission denied for function cleanup_studytrack_test_fixtures',
  'authenticated is rejected at runtime by function permissions'
);

reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

select ok(
  (
    select payload->>'deletedSessionCount' = '1'
      and payload->>'deletedSubjectCount' = '1'
    from (
      select public.cleanup_studytrack_test_fixtures(
        array[current_setting('studytrack.fixture_dedicated_user_id')::uuid]
      ) as payload
    ) result
  ),
  'cleanup returns the correct session and subject deletion counts'
);

reset role;

select ok(
  not exists (
    select 1 from public.study_sessions
    where id = (select fixture_session_id from fixture_test_ids)
  ),
  'fixture session is deleted'
);
select ok(
  exists (
    select 1 from public.study_sessions
    where id = (select ordinary_session_id from fixture_test_ids)
  ),
  'ordinary session is preserved'
);
select ok(
  exists (
    select 1 from public.study_sessions
    where id = (select mixed_session_id from fixture_test_ids)
  ),
  'mixed fixture and ordinary session is preserved'
);
select ok(
  not exists (
    select 1 from public.study_segments
    where session_id = (select fixture_session_id from fixture_test_ids)
  ),
  'fixture session segments are removed by the existing cascade'
);
select ok(
  not exists (
    select 1 from public.subjects
    where id = (select fixture_subject_id from fixture_test_ids)
  ),
  'unreferenced fixture subject is deleted'
);
select ok(
  exists (
    select 1 from public.subjects
    where id = (select mixed_fixture_subject_id from fixture_test_ids)
  ),
  'fixture subject referenced by a mixed session is preserved'
);
select ok(
  exists (
    select 1 from public.subjects
    where id = (select ordinary_subject_id from fixture_test_ids)
  ),
  'ordinary subject is preserved'
);
select ok(
  exists (
    select 1 from auth.users
    where id = (select dedicated_user_id from fixture_test_ids)
  ),
  'dedicated auth account is preserved'
);
select ok(
  exists (
    select 1 from auth.users
    where id = (select unmarked_user_id from fixture_test_ids)
  ),
  'unmarked auth account is preserved'
);

select * from finish();
rollback;
