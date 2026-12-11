create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'Asia/Kolkata',
  daily_goal_minutes integer not null default 300 check (daily_goal_minutes > 0 and daily_goal_minutes <= 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  normalized_name text not null check (length(normalized_name) > 0),
  color text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_name),
  unique (id, user_id)
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  normalized_name text not null check (length(normalized_name) > 0),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_name),
  unique (id, user_id)
);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  location_id uuid,
  status text not null check (status in ('active', 'paused', 'completed')),
  started_at timestamptz not null,
  ended_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (location_id, user_id) references public.locations(id, user_id),
  check ((status = 'completed' and ended_at is not null) or (status in ('active', 'paused') and ended_at is null)),
  check (ended_at is null or ended_at >= started_at)
);

create table public.study_segments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  subject_id uuid,
  segment_type text not null check (segment_type in ('focus', 'break')),
  topic text,
  started_at timestamptz not null,
  ended_at timestamptz,
  focus_rating smallint,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.study_sessions(id, user_id) on delete cascade,
  foreign key (subject_id, user_id) references public.subjects(id, user_id),
  check (ended_at is null or ended_at >= started_at),
  check (focus_rating is null or focus_rating between 1 and 5),
  check ((segment_type = 'focus' and subject_id is not null) or (segment_type = 'break' and subject_id is null)),
  check ((segment_type = 'focus') or (topic is null and focus_rating is null))
);

create table public.idempotency_keys (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation text not null check (operation in ('start', 'pause', 'resume', 'end', 'delete')),
  key text not null check (length(btrim(key)) between 16 and 200),
  request_hash text not null,
  response_json jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, operation, key)
);

create unique index one_open_session_per_user on public.study_sessions(user_id) where status in ('active', 'paused');
create unique index one_open_segment_per_session on public.study_segments(session_id) where ended_at is null;
create index subjects_user_archived_name on public.subjects(user_id, is_archived, normalized_name);
create index locations_user_archived_name on public.locations(user_id, is_archived, normalized_name);
create index sessions_user_started on public.study_sessions(user_id, started_at desc);
create index segments_user_started on public.study_segments(user_id, started_at desc);
create index segments_session_started on public.study_segments(session_id, started_at);
create index segments_subject_started on public.study_segments(subject_id, started_at);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.locations enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_segments enable row level security;
alter table public.idempotency_keys enable row level security;

create policy profiles_select_own on public.profiles for select using (id = auth.uid());
create policy subjects_select_own on public.subjects for select using (user_id = auth.uid());
create policy locations_select_own on public.locations for select using (user_id = auth.uid());
create policy sessions_select_own on public.study_sessions for select using (user_id = auth.uid());
create policy segments_select_own on public.study_segments for select using (user_id = auth.uid());
create policy idempotency_select_own on public.idempotency_keys for select using (user_id = auth.uid());

revoke insert, update, delete on public.profiles, public.subjects, public.locations, public.study_sessions, public.study_segments, public.idempotency_keys from anon, authenticated;
grant select on public.profiles, public.subjects, public.locations, public.study_sessions, public.study_segments to authenticated;

create or replace function public.start_study_session(
  p_idempotency_key text,
  p_subject_id uuid,
  p_topic text default null,
  p_location_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_hash text := encode(digest(coalesce(p_subject_id::text, '') || '|' || coalesce(p_topic, '') || '|' || coalesce(p_location_id::text, ''), 'sha256'), 'hex');
  v_previous jsonb;
  v_previous_hash text;
  v_session public.study_sessions;
  v_segment public.study_segments;
  v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if length(btrim(p_idempotency_key)) not between 16 and 200 then raise exception using message = 'IDEMPOTENCY_KEY_INVALID'; end if;
  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'start' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;
  perform 1 from public.profiles where id = v_user for update;
  if exists (select 1 from public.study_sessions where user_id = v_user and status in ('active', 'paused')) then raise exception using message = 'SESSION_ALREADY_OPEN'; end if;
  if not exists (select 1 from public.subjects where id = p_subject_id and user_id = v_user and not is_archived) then raise exception using message = 'SUBJECT_NOT_FOUND'; end if;
  if p_location_id is not null and not exists (select 1 from public.locations where id = p_location_id and user_id = v_user and not is_archived) then raise exception using message = 'LOCATION_NOT_FOUND'; end if;
  insert into public.study_sessions(user_id, location_id, status, started_at) values (v_user, p_location_id, 'active', clock_timestamp()) returning * into v_session;
  insert into public.study_segments(user_id, session_id, subject_id, segment_type, topic, started_at) values (v_user, v_session.id, p_subject_id, 'focus', nullif(btrim(p_topic), ''), v_session.started_at) returning * into v_segment;
  v_response := jsonb_build_object('operation', 'start', 'idempotencyKey', p_idempotency_key, 'replayed', false, 'session', to_jsonb(v_session), 'affectedSegments', jsonb_build_array(to_jsonb(v_segment)));
  insert into public.idempotency_keys values (v_user, 'start', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.pause_study_session(
  p_idempotency_key text, p_session_id uuid, p_focus_rating smallint, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_hash text := encode(digest(p_session_id::text || '|' || p_focus_rating::text || '|' || coalesce(p_notes, ''), 'sha256'), 'hex');
  v_previous jsonb; v_previous_hash text; v_session public.study_sessions; v_focus public.study_segments; v_break public.study_segments; v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_focus_rating not between 1 and 5 then raise exception using message = 'INVALID_FOCUS_RATING'; end if;
  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'pause' and key = p_idempotency_key;
  if v_previous is not null then if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if; return jsonb_set(v_previous, '{replayed}', 'true'::jsonb); end if;
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  if v_session.status <> 'active' then raise exception using message = 'SESSION_NOT_ACTIVE'; end if;
  select * into v_focus from public.study_segments where session_id = p_session_id and user_id = v_user and ended_at is null for update;
  if not found or v_focus.segment_type <> 'focus' then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;
  update public.study_segments set ended_at = clock_timestamp(), focus_rating = p_focus_rating, notes = nullif(btrim(p_notes), ''), updated_at = now() where id = v_focus.id returning * into v_focus;
  insert into public.study_segments(user_id, session_id, segment_type, started_at) values (v_user, p_session_id, 'break', clock_timestamp()) returning * into v_break;
  update public.study_sessions set status = 'paused', updated_at = now() where id = p_session_id returning * into v_session;
  v_response := jsonb_build_object('operation', 'pause', 'idempotencyKey', p_idempotency_key, 'replayed', false, 'session', to_jsonb(v_session), 'affectedSegments', jsonb_build_array(to_jsonb(v_focus), to_jsonb(v_break)));
  insert into public.idempotency_keys values (v_user, 'pause', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.resume_study_session(
  p_idempotency_key text, p_session_id uuid, p_topic text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid(); v_hash text := encode(digest(p_session_id::text || '|' || coalesce(p_topic, ''), 'sha256'), 'hex');
  v_previous jsonb; v_previous_hash text; v_session public.study_sessions; v_break public.study_segments; v_focus public.study_segments; v_new public.study_segments; v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'resume' and key = p_idempotency_key;
  if v_previous is not null then if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if; return jsonb_set(v_previous, '{replayed}', 'true'::jsonb); end if;
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  if v_session.status <> 'paused' then raise exception using message = 'SESSION_NOT_PAUSED'; end if;
  select * into v_break from public.study_segments where session_id = p_session_id and user_id = v_user and ended_at is null for update;
  if not found or v_break.segment_type <> 'break' then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;
  select * into v_focus from public.study_segments where session_id = p_session_id and user_id = v_user and segment_type = 'focus' order by started_at desc limit 1;
  update public.study_segments set ended_at = clock_timestamp(), updated_at = now() where id = v_break.id returning * into v_break;
  insert into public.study_segments(user_id, session_id, subject_id, segment_type, topic, started_at) values (v_user, p_session_id, v_focus.subject_id, 'focus', coalesce(nullif(btrim(p_topic), ''), v_focus.topic), clock_timestamp()) returning * into v_new;
  update public.study_sessions set status = 'active', updated_at = now() where id = p_session_id returning * into v_session;
  v_response := jsonb_build_object('operation', 'resume', 'idempotencyKey', p_idempotency_key, 'replayed', false, 'session', to_jsonb(v_session), 'affectedSegments', jsonb_build_array(to_jsonb(v_break), to_jsonb(v_new)));
  insert into public.idempotency_keys values (v_user, 'resume', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.end_study_session(
  p_idempotency_key text, p_session_id uuid, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid(); v_hash text := encode(digest(p_session_id::text || '|' || coalesce(p_notes, ''), 'sha256'), 'hex');
  v_previous jsonb; v_previous_hash text; v_session public.study_sessions; v_segment public.study_segments; v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'end' and key = p_idempotency_key;
  if v_previous is not null then if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if; return jsonb_set(v_previous, '{replayed}', 'true'::jsonb); end if;
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  if v_session.status = 'completed' then raise exception using message = 'SESSION_ALREADY_COMPLETED'; end if;
  select * into v_segment from public.study_segments where session_id = p_session_id and user_id = v_user and ended_at is null for update;
  if not found then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;
  update public.study_segments set ended_at = clock_timestamp(), updated_at = now() where id = v_segment.id returning * into v_segment;
  update public.study_sessions set status = 'completed', ended_at = clock_timestamp(), notes = coalesce(nullif(btrim(p_notes), ''), notes), updated_at = now() where id = p_session_id returning * into v_session;
  v_response := jsonb_build_object('operation', 'end', 'idempotencyKey', p_idempotency_key, 'replayed', false, 'session', to_jsonb(v_session), 'affectedSegments', jsonb_build_array(to_jsonb(v_segment)));
  insert into public.idempotency_keys values (v_user, 'end', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.delete_study_session(
  p_idempotency_key text, p_session_id uuid
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid(); v_hash text := encode(digest(p_session_id::text, 'sha256'), 'hex');
  v_previous jsonb; v_previous_hash text; v_session public.study_sessions; v_segments jsonb; v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'delete' and key = p_idempotency_key;
  if v_previous is not null then if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if; return jsonb_set(v_previous, '{replayed}', 'true'::jsonb); end if;
  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  select coalesce(jsonb_agg(to_jsonb(s) order by s.started_at), '[]'::jsonb) into v_segments from public.study_segments s where s.session_id = p_session_id and s.user_id = v_user;
  v_response := jsonb_build_object('operation', 'delete', 'idempotencyKey', p_idempotency_key, 'replayed', false, 'session', to_jsonb(v_session), 'affectedSegments', v_segments);
  delete from public.study_sessions where id = p_session_id and user_id = v_user;
  insert into public.idempotency_keys values (v_user, 'delete', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

revoke all on function public.start_study_session(text, uuid, text, uuid) from public;
revoke all on function public.pause_study_session(text, uuid, smallint, text) from public;
revoke all on function public.resume_study_session(text, uuid, text) from public;
revoke all on function public.end_study_session(text, uuid, text) from public;
revoke all on function public.delete_study_session(text, uuid) from public;
grant execute on function public.start_study_session(text, uuid, text, uuid) to authenticated;
grant execute on function public.pause_study_session(text, uuid, smallint, text) to authenticated;
grant execute on function public.resume_study_session(text, uuid, text) to authenticated;
grant execute on function public.end_study_session(text, uuid, text) to authenticated;
grant execute on function public.delete_study_session(text, uuid) to authenticated;

