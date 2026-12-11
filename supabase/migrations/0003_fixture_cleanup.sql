create or replace function public.cleanup_studytrack_test_fixtures(
  p_user_ids uuid[]
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_prefix constant text := '__studytrack_integration__';
  v_expected_count integer;
  v_verified_count integer;
  v_fixture_session_ids uuid[];
  v_deleted_sessions integer := 0;
  v_deleted_subjects integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception using message = 'UNAUTHORIZED';
  end if;

  if p_user_ids is null
     or cardinality(p_user_ids) < 1
     or cardinality(p_user_ids) > 10
     or exists (select 1 from unnest(p_user_ids) as ids(id) where id is null)
  then
    raise exception using message = 'INVALID_FIXTURE_USER_IDS';
  end if;

  select count(*) into v_expected_count
  from (select distinct id from unnest(p_user_ids) as ids(id)) unique_ids;

  if v_expected_count <> cardinality(p_user_ids) then
    raise exception using message = 'INVALID_FIXTURE_USER_IDS';
  end if;

  select count(*) into v_verified_count
  from auth.users u
  where u.id = any(p_user_ids)
    and u.raw_user_meta_data @> '{"studytrackDedicatedTestUser": true}'::jsonb;

  if v_verified_count <> cardinality(p_user_ids) then
    raise exception using message = 'FIXTURE_USER_NOT_DEDICATED';
  end if;

  select coalesce(array_agg(s.id), '{}'::uuid[]) into v_fixture_session_ids
  from public.study_sessions s
  where s.user_id = any(p_user_ids)
    -- Fixture-session invariant:
    --   * at least one focus segment exists;
    --   * every focus segment has the hardcoded topic marker and references a
    --     subject with the hardcoded name marker;
    --   * break segments are accepted only in their schema-valid, unmarked
    --     form because breaks cannot carry fixture metadata;
    --   * any ordinary or otherwise invalid segment preserves the session.
    and exists (
      select 1
      from public.study_segments fixture_segment
      where fixture_segment.session_id = s.id
        and fixture_segment.segment_type = 'focus'
        and left(coalesce(fixture_segment.topic, ''), length(v_prefix)) = v_prefix
        and exists (
          select 1
          from public.subjects fixture_subject
          where fixture_subject.id = fixture_segment.subject_id
            and fixture_subject.user_id = s.user_id
            and left(fixture_subject.name, length(v_prefix)) = v_prefix
        )
    )
    and not exists (
      select 1
      from public.study_segments segment
      where segment.session_id = s.id
        and not (
          (
            segment.segment_type = 'break'
            and segment.subject_id is null
            and segment.topic is null
            and segment.focus_rating is null
          )
          or (
            segment.segment_type = 'focus'
            and left(coalesce(segment.topic, ''), length(v_prefix)) = v_prefix
            and exists (
              select 1
              from public.subjects fixture_subject
              where fixture_subject.id = segment.subject_id
                and fixture_subject.user_id = s.user_id
                and left(fixture_subject.name, length(v_prefix)) = v_prefix
            )
          )
        )
    );

  if cardinality(v_fixture_session_ids) > 0 then
    -- study_segments.session_id references study_sessions(id, user_id) with
    -- ON DELETE CASCADE in 0001_initial.sql. Delete sessions first so their
    -- related segments are removed by the existing foreign key.
    delete from public.study_sessions
    where id = any(v_fixture_session_ids);
    get diagnostics v_deleted_sessions = row_count;
  end if;

  -- Delete prefixed subjects only after session cascades and only when no
  -- remaining segment references them.
  delete from public.subjects s
  where s.user_id = any(p_user_ids)
    and left(s.name, length(v_prefix)) = v_prefix
    and not exists (
      select 1 from public.study_segments remaining_segment
      where remaining_segment.subject_id = s.id
    );
  get diagnostics v_deleted_subjects = row_count;

  return jsonb_build_object(
    'deletedSessionCount', v_deleted_sessions,
    'deletedSubjectCount', v_deleted_subjects,
    'fixturePrefix', v_prefix
  );
end;
$$;

revoke all on function public.cleanup_studytrack_test_fixtures(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.cleanup_studytrack_test_fixtures(uuid[]) to service_role;

