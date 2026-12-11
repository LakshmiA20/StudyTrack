begin;

select plan(18);

select ok(
  to_regprocedure('public.create_studytrack_fixture_subjects(uuid,uuid)') is not null,
  'fixture subject setup function exists'
);
select ok(
  has_function_privilege('service_role', 'public.create_studytrack_fixture_subjects(uuid,uuid)', 'EXECUTE'),
  'service_role can execute fixture subject setup'
);
select ok(
  not has_function_privilege('anon', 'public.create_studytrack_fixture_subjects(uuid,uuid)', 'EXECUTE'),
  'anon cannot execute fixture subject setup'
);
select ok(
  not has_function_privilege('authenticated', 'public.create_studytrack_fixture_subjects(uuid,uuid)', 'EXECUTE'),
  'authenticated cannot execute fixture subject setup'
);
select ok(
  not exists (
    select 1
    from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) privilege
    where p.oid = 'public.create_studytrack_fixture_subjects(uuid,uuid)'::regprocedure
      and privilege.grantee = 0
      and privilege.privilege_type = 'EXECUTE'
  ),
  'PUBLIC cannot execute fixture subject setup'
);
select ok(
  position('SECURITY DEFINER' in upper(pg_get_functiondef('public.create_studytrack_fixture_subjects(uuid,uuid)'::regprocedure))) > 0
    and position('pg_catalog' in pg_get_functiondef('public.create_studytrack_fixture_subjects(uuid,uuid)'::regprocedure)) > 0
    and position('service_role' in pg_get_functiondef('public.create_studytrack_fixture_subjects(uuid,uuid)'::regprocedure)) > 0,
  'function uses restricted security-definer execution and service-role validation'
);

create temporary table fixture_setup_test_ids (
  primary_user_id uuid not null,
  secondary_user_id uuid not null,
  unmarked_user_id uuid not null
) on commit drop;

do $$
declare
  v_primary_user uuid := gen_random_uuid();
  v_secondary_user uuid := gen_random_uuid();
  v_unmarked_user uuid := gen_random_uuid();
  v_now timestamptz := clock_timestamp();
begin
  insert into auth.users (
    id, aud, role, email, encrypted_password,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  )
  values
    (
      v_primary_user,
      'authenticated',
      'authenticated',
      'studytrack-pgtap-setup-primary-' || replace(v_primary_user::text, '-', '') || '@example.invalid',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"studytrackDedicatedTestUser":true}'::jsonb,
      v_now,
      v_now
    ),
    (
      v_secondary_user,
      'authenticated',
      'authenticated',
      'studytrack-pgtap-setup-secondary-' || replace(v_secondary_user::text, '-', '') || '@example.invalid',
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
      'studytrack-pgtap-setup-unmarked-' || replace(v_unmarked_user::text, '-', '') || '@example.invalid',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      v_now,
      v_now
    );

  insert into fixture_setup_test_ids
  values (v_primary_user, v_secondary_user, v_unmarked_user);
end;
$$;

select ok(exists (select 1 from fixture_setup_test_ids), 'isolated setup identities were prepared');

/* Role-switched RPC calls use transaction-local settings, not temp-table access. */
select set_config(
  'studytrack.fixture_setup_primary_user_id',
  (select primary_user_id::text from fixture_setup_test_ids),
  true
);
select set_config(
  'studytrack.fixture_setup_secondary_user_id',
  (select secondary_user_id::text from fixture_setup_test_ids),
  true
);
select set_config(
  'studytrack.fixture_setup_unmarked_user_id',
  (select unmarked_user_id::text from fixture_setup_test_ids),
  true
);

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select throws_ok(
  $$select public.create_studytrack_fixture_subjects(null::uuid, current_setting('studytrack.fixture_setup_secondary_user_id')::uuid)$$,
  'P0001',
  'INVALID_FIXTURE_USER_IDS',
  'null user IDs are rejected'
);
select throws_ok(
  $$select public.create_studytrack_fixture_subjects(current_setting('studytrack.fixture_setup_primary_user_id')::uuid, current_setting('studytrack.fixture_setup_primary_user_id')::uuid)$$,
  'P0001',
  'INVALID_FIXTURE_USER_IDS',
  'identical user IDs are rejected'
);
select throws_ok(
  $$select public.create_studytrack_fixture_subjects(current_setting('studytrack.fixture_setup_unmarked_user_id')::uuid, current_setting('studytrack.fixture_setup_secondary_user_id')::uuid)$$,
  'P0001',
  'FIXTURE_USER_NOT_DEDICATED',
  'unmarked users are rejected'
);

select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  $$select public.create_studytrack_fixture_subjects(null::uuid, null::uuid)$$,
  'P0001',
  'UNAUTHORIZED',
  'runtime JWT-role validation rejects an authenticated claim'
);

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok(
  $$select public.create_studytrack_fixture_subjects(null::uuid, null::uuid)$$,
  '42501',
  'permission denied for function create_studytrack_fixture_subjects',
  'anon is rejected at runtime by function permissions'
);

reset role;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$select public.create_studytrack_fixture_subjects(null::uuid, null::uuid)$$,
  '42501',
  'permission denied for function create_studytrack_fixture_subjects',
  'authenticated is rejected at runtime by function permissions'
);

reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select set_config(
  'studytrack.fixture_setup_payload',
  public.create_studytrack_fixture_subjects(
    current_setting('studytrack.fixture_setup_primary_user_id')::uuid,
    current_setting('studytrack.fixture_setup_secondary_user_id')::uuid
  )::text,
  true
);
select ok(
  current_setting('studytrack.fixture_setup_payload')::jsonb->>'fixturePrefix' = '__studytrack_integration__',
  'successful setup returns the fixture prefix'
);

/* A second call must return the same IDs and create no duplicate subjects. */
select set_config(
  'studytrack.fixture_setup_retry_payload',
  public.create_studytrack_fixture_subjects(
    current_setting('studytrack.fixture_setup_primary_user_id')::uuid,
    current_setting('studytrack.fixture_setup_secondary_user_id')::uuid
  )::text,
  true
);

reset role;

select ok(
  (current_setting('studytrack.fixture_setup_payload')::jsonb->>'primarySubjectId')::uuid = (
    select s.id
    from public.subjects s
    where s.user_id = (select primary_user_id from fixture_setup_test_ids)
      and s.normalized_name = lower('__studytrack_integration__primary-subject-' || (select primary_user_id::text from fixture_setup_test_ids))
  )
  and (current_setting('studytrack.fixture_setup_payload')::jsonb->>'secondarySubjectId')::uuid = (
    select s.id
    from public.subjects s
    where s.user_id = (select secondary_user_id from fixture_setup_test_ids)
      and s.normalized_name = lower('__studytrack_integration__secondary-subject-' || (select secondary_user_id::text from fixture_setup_test_ids))
  ),
  'returned subject IDs match the created subjects'
);
select ok(
  (
    select count(*) = 2
    from public.subjects s
    where s.user_id in (
      (select primary_user_id from fixture_setup_test_ids),
      (select secondary_user_id from fixture_setup_test_ids)
    )
      and left(s.name, length('__studytrack_integration__')) = '__studytrack_integration__'
  ),
  'created subjects have the fixture prefix and correct ownership'
);
select ok(
  current_setting('studytrack.fixture_setup_payload')::jsonb = current_setting('studytrack.fixture_setup_retry_payload')::jsonb
    and (
      select count(*) = 2
      from public.subjects s
      where s.user_id in (
        (select primary_user_id from fixture_setup_test_ids),
        (select secondary_user_id from fixture_setup_test_ids)
      )
        and left(s.name, length('__studytrack_integration__')) = '__studytrack_integration__'
    ),
  'repeated setup returns the original subject IDs without duplicates'
);
select ok(
  (
    select count(*) = 3
    from auth.users
    where id in (
      (select primary_user_id from fixture_setup_test_ids),
      (select secondary_user_id from fixture_setup_test_ids),
      (select unmarked_user_id from fixture_setup_test_ids)
    )
  ),
  'all auth accounts are preserved'
);

select * from finish();
rollback;
