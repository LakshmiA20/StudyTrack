create or replace function public.is_supported_timezone(p_timezone text)
returns boolean
language sql
stable
set search_path = pg_catalog
as $$
  select exists (select 1 from pg_timezone_names where name = p_timezone);
$$;

alter table public.profiles
  add constraint profiles_timezone_supported check (public.is_supported_timezone(timezone));

alter table public.study_segments
  add constraint study_segments_focus_rating_closed
  check (focus_rating is null or (segment_type = 'focus' and ended_at is not null));

create or replace function public.session_json(p_session public.study_sessions)
returns jsonb
language sql
immutable
set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'id', p_session.id,
    'userId', p_session.user_id,
    'locationId', p_session.location_id,
    'status', p_session.status,
    'startedAt', p_session.started_at,
    'endedAt', p_session.ended_at,
    'notes', p_session.notes,
    'createdAt', p_session.created_at,
    'updatedAt', p_session.updated_at
  );
$$;

create or replace function public.segment_json(p_segment public.study_segments)
returns jsonb
language sql
immutable
set search_path = pg_catalog
as $$
  select jsonb_build_object(
    'id', p_segment.id,
    'sessionId', p_segment.session_id,
    'userId', p_segment.user_id,
    'subjectId', p_segment.subject_id,
    'segmentType', p_segment.segment_type,
    'topic', p_segment.topic,
    'startedAt', p_segment.started_at,
    'endedAt', p_segment.ended_at,
    'focusRating', p_segment.focus_rating,
    'notes', p_segment.notes,
    'createdAt', p_segment.created_at,
    'updatedAt', p_segment.updated_at
  );
$$;

create or replace function public.lifecycle_request_hash(p_operation text, p_payload jsonb)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select encode(extensions.digest(convert_to(p_operation || ':' || p_payload::text, 'UTF8'), 'sha256'), 'hex');
$$;

create or replace function public.require_profile_lock(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  perform 1 from public.profiles where id = p_user for update;
  if not found then
    raise exception using message = 'PROFILE_NOT_FOUND';
  end if;
end;
$$;

create or replace function public.validate_segment_bounds()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_session public.study_sessions;
begin
  select * into v_session
  from public.study_sessions
  where id = new.session_id and user_id = new.user_id;

  if not found then
    return new;
  end if;

  if new.started_at < v_session.started_at then
    raise exception using message = 'INVALID_SEGMENT_STATE';
  end if;

  if v_session.ended_at is not null and (new.ended_at is null or new.ended_at > v_session.ended_at) then
    raise exception using message = 'INVALID_SEGMENT_STATE';
  end if;

  return new;
end;
$$;

drop trigger if exists study_segments_bounds_check on public.study_segments;
create trigger study_segments_bounds_check
  before insert or update on public.study_segments
  for each row execute function public.validate_segment_bounds();

create or replace function public.validate_session_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_session public.study_sessions;
  v_open_count integer;
  v_focus_count integer;
  v_break_count integer;
begin
  if tg_table_name = 'study_sessions' then
    if tg_op = 'DELETE' then
      v_session := old;
    else
      v_session := new;
    end if;
  else
    select * into v_session
    from public.study_sessions
    where id = case when tg_op = 'DELETE' then old.session_id else new.session_id end;
    if not found then
      if tg_op = 'DELETE' then return old; else return new; end if;
    end if;
  end if;

  select count(*)::integer,
         count(*) filter (where segment_type = 'focus')::integer,
         count(*) filter (where segment_type = 'break')::integer
  into v_open_count, v_focus_count, v_break_count
  from public.study_segments
  where session_id = v_session.id and ended_at is null;

  if v_session.status = 'active' and (v_open_count <> 1 or v_focus_count <> 1) then
    raise exception using message = 'INVALID_SEGMENT_STATE';
  end if;

  if v_session.status = 'paused' and (v_open_count <> 1 or v_break_count <> 1) then
    raise exception using message = 'INVALID_SEGMENT_STATE';
  end if;

  if v_session.status = 'completed' and v_open_count <> 0 then
    raise exception using message = 'INVALID_SEGMENT_STATE';
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists study_sessions_lifecycle_check on public.study_sessions;
create constraint trigger study_sessions_lifecycle_check
  after insert or update on public.study_sessions
  deferrable initially deferred
  for each row execute function public.validate_session_lifecycle();

drop trigger if exists study_segments_lifecycle_check on public.study_segments;
create constraint trigger study_segments_lifecycle_check
  after insert or update or delete on public.study_segments
  deferrable initially deferred
  for each row execute function public.validate_session_lifecycle();

create or replace function public.start_study_session(
  p_idempotency_key text,
  p_subject_id uuid,
  p_topic text default null,
  p_location_id uuid default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_topic text := nullif(btrim(p_topic), '');
  v_hash text;
  v_previous jsonb;
  v_previous_hash text;
  v_session public.study_sessions;
  v_segment public.study_segments;
  v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 16 and 200 then raise exception using message = 'IDEMPOTENCY_KEY_INVALID'; end if;
  v_hash := public.lifecycle_request_hash('start', jsonb_build_object('subjectId', p_subject_id::text, 'topic', v_topic, 'locationId', p_location_id::text));

  select request_hash, response_json into v_previous_hash, v_previous
  from public.idempotency_keys
  where user_id = v_user and operation = 'start' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  perform public.require_profile_lock(v_user);

  select request_hash, response_json into v_previous_hash, v_previous
  from public.idempotency_keys
  where user_id = v_user and operation = 'start' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  if exists (select 1 from public.study_sessions where user_id = v_user and status in ('active', 'paused')) then raise exception using message = 'SESSION_ALREADY_OPEN'; end if;
  if not exists (select 1 from public.subjects where id = p_subject_id and user_id = v_user and not is_archived) then raise exception using message = 'SUBJECT_NOT_FOUND'; end if;
  if p_location_id is not null and not exists (select 1 from public.locations where id = p_location_id and user_id = v_user and not is_archived) then raise exception using message = 'LOCATION_NOT_FOUND'; end if;

  insert into public.study_sessions(user_id, location_id, status, started_at)
  values (v_user, p_location_id, 'active', clock_timestamp())
  returning * into v_session;

  insert into public.study_segments(user_id, session_id, subject_id, segment_type, topic, started_at)
  values (v_user, v_session.id, p_subject_id, 'focus', v_topic, v_session.started_at)
  returning * into v_segment;

  v_response := jsonb_build_object(
    'operation', 'start',
    'idempotencyKey', p_idempotency_key,
    'replayed', false,
    'session', public.session_json(v_session),
    'affectedSegments', jsonb_build_array(public.segment_json(v_segment))
  );
  insert into public.idempotency_keys values (v_user, 'start', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.pause_study_session(
  p_idempotency_key text, p_session_id uuid, p_focus_rating smallint, p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_notes text := nullif(btrim(p_notes), '');
  v_hash text;
  v_previous jsonb;
  v_previous_hash text;
  v_session public.study_sessions;
  v_focus public.study_segments;
  v_break public.study_segments;
  v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 16 and 200 then raise exception using message = 'IDEMPOTENCY_KEY_INVALID'; end if;
  if p_focus_rating is null or p_focus_rating not between 1 and 5 then raise exception using message = 'INVALID_FOCUS_RATING'; end if;
  v_hash := public.lifecycle_request_hash('pause', jsonb_build_object('sessionId', p_session_id::text, 'focusRating', p_focus_rating, 'notes', v_notes));

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'pause' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  perform public.require_profile_lock(v_user);

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'pause' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  if v_session.status <> 'active' then raise exception using message = 'SESSION_NOT_ACTIVE'; end if;

  select * into v_focus from public.study_segments where session_id = p_session_id and user_id = v_user and ended_at is null for update;
  if not found or v_focus.segment_type <> 'focus' then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;

  update public.study_segments
  set ended_at = clock_timestamp(), focus_rating = p_focus_rating, notes = v_notes, updated_at = now()
  where id = v_focus.id
  returning * into v_focus;

  insert into public.study_segments(user_id, session_id, segment_type, started_at)
  values (v_user, p_session_id, 'break', clock_timestamp())
  returning * into v_break;

  update public.study_sessions set status = 'paused', updated_at = now()
  where id = p_session_id returning * into v_session;

  v_response := jsonb_build_object(
    'operation', 'pause',
    'idempotencyKey', p_idempotency_key,
    'replayed', false,
    'session', public.session_json(v_session),
    'affectedSegments', jsonb_build_array(public.segment_json(v_focus), public.segment_json(v_break))
  );
  insert into public.idempotency_keys values (v_user, 'pause', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.resume_study_session(
  p_idempotency_key text, p_session_id uuid, p_topic text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_topic text := nullif(btrim(p_topic), '');
  v_hash text;
  v_previous jsonb;
  v_previous_hash text;
  v_session public.study_sessions;
  v_break public.study_segments;
  v_focus public.study_segments;
  v_new public.study_segments;
  v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 16 and 200 then raise exception using message = 'IDEMPOTENCY_KEY_INVALID'; end if;
  v_hash := public.lifecycle_request_hash('resume', jsonb_build_object('sessionId', p_session_id::text, 'topic', v_topic));

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'resume' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  perform public.require_profile_lock(v_user);

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'resume' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  if v_session.status <> 'paused' then raise exception using message = 'SESSION_NOT_PAUSED'; end if;

  select * into v_break from public.study_segments where session_id = p_session_id and user_id = v_user and ended_at is null for update;
  if not found or v_break.segment_type <> 'break' then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;
  select * into v_focus from public.study_segments where session_id = p_session_id and user_id = v_user and segment_type = 'focus' order by started_at desc limit 1;
  if not found then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;

  update public.study_segments set ended_at = clock_timestamp(), updated_at = now()
  where id = v_break.id returning * into v_break;

  insert into public.study_segments(user_id, session_id, subject_id, segment_type, topic, started_at)
  values (v_user, p_session_id, v_focus.subject_id, 'focus', coalesce(v_topic, v_focus.topic), clock_timestamp())
  returning * into v_new;

  update public.study_sessions set status = 'active', updated_at = now()
  where id = p_session_id returning * into v_session;

  v_response := jsonb_build_object(
    'operation', 'resume',
    'idempotencyKey', p_idempotency_key,
    'replayed', false,
    'session', public.session_json(v_session),
    'affectedSegments', jsonb_build_array(public.segment_json(v_break), public.segment_json(v_new))
  );
  insert into public.idempotency_keys values (v_user, 'resume', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.end_study_session(
  p_idempotency_key text, p_session_id uuid, p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_notes text := nullif(btrim(p_notes), '');
  v_hash text;
  v_previous jsonb;
  v_previous_hash text;
  v_session public.study_sessions;
  v_segment public.study_segments;
  v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 16 and 200 then raise exception using message = 'IDEMPOTENCY_KEY_INVALID'; end if;
  v_hash := public.lifecycle_request_hash('end', jsonb_build_object('sessionId', p_session_id::text, 'notes', v_notes));

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'end' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  perform public.require_profile_lock(v_user);

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'end' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;
  if v_session.status = 'completed' then raise exception using message = 'SESSION_ALREADY_COMPLETED'; end if;

  select * into v_segment from public.study_segments where session_id = p_session_id and user_id = v_user and ended_at is null for update;
  if not found then raise exception using message = 'INVALID_SEGMENT_STATE'; end if;

  update public.study_segments set ended_at = clock_timestamp(), updated_at = now()
  where id = v_segment.id returning * into v_segment;

  update public.study_sessions
  set status = 'completed', ended_at = clock_timestamp(), notes = coalesce(v_notes, notes), updated_at = now()
  where id = p_session_id returning * into v_session;

  v_response := jsonb_build_object(
    'operation', 'end',
    'idempotencyKey', p_idempotency_key,
    'replayed', false,
    'session', public.session_json(v_session),
    'affectedSegments', jsonb_build_array(public.segment_json(v_segment))
  );
  insert into public.idempotency_keys values (v_user, 'end', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.delete_study_session(
  p_idempotency_key text, p_session_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_hash text;
  v_previous jsonb;
  v_previous_hash text;
  v_session public.study_sessions;
  v_segments jsonb;
  v_response jsonb;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) not between 16 and 200 then raise exception using message = 'IDEMPOTENCY_KEY_INVALID'; end if;
  v_hash := public.lifecycle_request_hash('delete', jsonb_build_object('sessionId', p_session_id::text));

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'delete' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  perform public.require_profile_lock(v_user);

  select request_hash, response_json into v_previous_hash, v_previous from public.idempotency_keys where user_id = v_user and operation = 'delete' and key = p_idempotency_key;
  if v_previous is not null then
    if v_previous_hash <> v_hash then raise exception using message = 'IDEMPOTENCY_KEY_REUSED'; end if;
    return jsonb_set(v_previous, '{replayed}', 'true'::jsonb);
  end if;

  select * into v_session from public.study_sessions where id = p_session_id and user_id = v_user for update;
  if not found then raise exception using message = 'SESSION_NOT_FOUND'; end if;

  select coalesce(jsonb_agg(public.segment_json(s) order by s.started_at), '[]'::jsonb)
  into v_segments
  from public.study_segments s
  where s.session_id = p_session_id and s.user_id = v_user;

  v_response := jsonb_build_object(
    'operation', 'delete',
    'idempotencyKey', p_idempotency_key,
    'replayed', false,
    'session', public.session_json(v_session),
    'affectedSegments', v_segments
  );

  delete from public.study_sessions where id = p_session_id and user_id = v_user;
  insert into public.idempotency_keys values (v_user, 'delete', p_idempotency_key, v_hash, v_response);
  return v_response;
end;
$$;

create or replace function public.update_profile(
  p_display_name text,
  p_timezone text,
  p_daily_goal_minutes integer
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  perform public.require_profile_lock(v_user);
  if p_timezone is null or not public.is_supported_timezone(p_timezone) then raise exception using message = 'INVALID_TIMEZONE'; end if;
  if p_daily_goal_minutes is null or p_daily_goal_minutes not between 1 and 1440 then raise exception using message = 'INVALID_INPUT'; end if;
  update public.profiles
  set display_name = nullif(btrim(p_display_name), ''), timezone = p_timezone, daily_goal_minutes = p_daily_goal_minutes, updated_at = now()
  where id = v_user
  returning * into v_profile;
  return jsonb_build_object('id', v_profile.id, 'displayName', v_profile.display_name, 'timezone', v_profile.timezone, 'dailyGoalMinutes', v_profile.daily_goal_minutes);
end;
$$;

create or replace function public.repair_profile()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  insert into public.profiles(id) values (v_user) on conflict (id) do nothing;
  select * into v_profile from public.profiles where id = v_user;
  return jsonb_build_object('id', v_profile.id, 'displayName', v_profile.display_name, 'timezone', v_profile.timezone, 'dailyGoalMinutes', v_profile.daily_goal_minutes);
end;
$$;

revoke all on public.profiles, public.subjects, public.locations, public.study_sessions, public.study_segments, public.idempotency_keys from anon, authenticated;
grant select on public.profiles, public.subjects, public.locations, public.study_sessions, public.study_segments to authenticated;

revoke all on function public.require_profile_lock(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.session_json(public.study_sessions) from public, anon, authenticated;
revoke all on function public.segment_json(public.study_segments) from public, anon, authenticated;
revoke all on function public.lifecycle_request_hash(text, jsonb) from public, anon, authenticated;
revoke all on function public.start_study_session(text, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.pause_study_session(text, uuid, smallint, text) from public, anon, authenticated;
revoke all on function public.resume_study_session(text, uuid, text) from public, anon, authenticated;
revoke all on function public.end_study_session(text, uuid, text) from public, anon, authenticated;
revoke all on function public.delete_study_session(text, uuid) from public, anon, authenticated;
revoke all on function public.update_profile(text, text, integer) from public, anon, authenticated;
revoke all on function public.repair_profile() from public, anon, authenticated;
grant execute on function public.start_study_session(text, uuid, text, uuid) to authenticated;
grant execute on function public.pause_study_session(text, uuid, smallint, text) to authenticated;
grant execute on function public.resume_study_session(text, uuid, text) to authenticated;
grant execute on function public.end_study_session(text, uuid, text) to authenticated;
grant execute on function public.delete_study_session(text, uuid) to authenticated;
grant execute on function public.update_profile(text, text, integer) to authenticated;
grant execute on function public.repair_profile() to authenticated;

