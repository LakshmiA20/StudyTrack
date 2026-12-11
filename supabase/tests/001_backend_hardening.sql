begin;

select plan(18);

select ok(to_regclass('public.profiles') is not null, 'profiles table exists');
select ok(to_regclass('public.subjects') is not null, 'subjects table exists');
select ok(to_regclass('public.locations') is not null, 'locations table exists');
select ok(to_regclass('public.study_sessions') is not null, 'study_sessions table exists');
select ok(to_regclass('public.study_segments') is not null, 'study_segments table exists');
select ok(to_regclass('public.idempotency_keys') is not null, 'idempotency_keys table exists');

select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'profiles has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.subjects'::regclass), 'subjects has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.locations'::regclass), 'locations has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.study_sessions'::regclass), 'study_sessions has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.study_segments'::regclass), 'study_segments has RLS enabled');

select ok(exists (select 1 from pg_indexes where indexname = 'one_open_session_per_user'), 'one open session index exists');
select ok(exists (select 1 from pg_indexes where indexname = 'one_open_segment_per_session'), 'one open segment index exists');

select ok(exists (select 1 from pg_proc where proname = 'start_study_session'), 'start RPC exists');
select ok(exists (select 1 from pg_proc where proname = 'pause_study_session'), 'pause RPC exists');
select ok(exists (select 1 from pg_proc where proname = 'resume_study_session'), 'resume RPC exists');
select ok(exists (select 1 from pg_proc where proname = 'end_study_session'), 'end RPC exists');
select ok(exists (select 1 from pg_proc where proname = 'delete_study_session'), 'delete RPC exists');

select * from finish();
rollback;

