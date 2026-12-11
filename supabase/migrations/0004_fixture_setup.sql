create or replace function public.create_studytrack_fixture_subjects(
  p_primary_user_id uuid,
  p_secondary_user_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_prefix constant text := '__studytrack_integration__';
  v_primary_name text := v_prefix || 'primary-subject-' || p_primary_user_id::text;
  v_secondary_name text := v_prefix || 'secondary-subject-' || p_secondary_user_id::text;
  v_verified_count integer;
  v_primary_subject_id uuid;
  v_secondary_subject_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using message = 'UNAUTHORIZED';
  end if;

  if p_primary_user_id is null
     or p_secondary_user_id is null
     or p_primary_user_id = p_secondary_user_id
  then
    raise exception using message = 'INVALID_FIXTURE_USER_IDS';
  end if;

  select count(*)::integer
    into v_verified_count
  from auth.users u
  where u.id in (p_primary_user_id, p_secondary_user_id)
    and u.raw_user_meta_data @> '{"studytrackDedicatedTestUser": true}'::jsonb;

  if v_verified_count <> 2 then
    raise exception using message = 'FIXTURE_USER_NOT_DEDICATED';
  end if;

  /* Deterministic names make retries idempotent under subjects' unique key. */
  insert into public.subjects(user_id, name, normalized_name)
  values (p_primary_user_id, v_primary_name, lower(v_primary_name))
  on conflict (user_id, normalized_name) do nothing;

  insert into public.subjects(user_id, name, normalized_name)
  values (p_secondary_user_id, v_secondary_name, lower(v_secondary_name))
  on conflict (user_id, normalized_name) do nothing;

  select s.id
    into v_primary_subject_id
  from public.subjects s
  where s.user_id = p_primary_user_id
    and s.normalized_name = lower(v_primary_name);

  select s.id
    into v_secondary_subject_id
  from public.subjects s
  where s.user_id = p_secondary_user_id
    and s.normalized_name = lower(v_secondary_name);

  if v_primary_subject_id is null or v_secondary_subject_id is null then
    raise exception using message = 'FIXTURE_SUBJECT_CREATION_FAILED';
  end if;

  return jsonb_build_object(
    'primarySubjectId', v_primary_subject_id,
    'secondarySubjectId', v_secondary_subject_id,
    'fixturePrefix', v_prefix
  );
end;
$$;

revoke all on function public.create_studytrack_fixture_subjects(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.create_studytrack_fixture_subjects(uuid, uuid)
  to service_role;
