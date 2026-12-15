create or replace function public.create_location(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_name text := nullif(btrim(p_name), '');
  v_normalized text := lower(nullif(btrim(p_name), ''));
  v_location public.locations;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if v_name is null or length(v_name) > 100 then raise exception using message = 'INVALID_INPUT'; end if;

  insert into public.locations(user_id, name, normalized_name)
  values (v_user, v_name, v_normalized)
  on conflict (user_id, normalized_name) do update
    set name = excluded.name, is_archived = false, updated_at = now()
  returning * into v_location;

  return jsonb_build_object(
    'id', v_location.id,
    'name', v_location.name,
    'isArchived', v_location.is_archived
  );
end;
$$;

create or replace function public.rename_location(p_location_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_name text := nullif(btrim(p_name), '');
  v_normalized text := lower(nullif(btrim(p_name), ''));
  v_location public.locations;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_location_id is null or v_name is null or length(v_name) > 100 then
    raise exception using message = 'INVALID_INPUT';
  end if;
  if exists (
    select 1 from public.locations
    where user_id = v_user and normalized_name = v_normalized and id <> p_location_id
  ) then
    raise exception using message = 'INVALID_INPUT';
  end if;

  update public.locations
  set name = v_name, normalized_name = v_normalized, updated_at = now()
  where id = p_location_id and user_id = v_user
  returning * into v_location;

  if v_location.id is null then raise exception using message = 'LOCATION_NOT_FOUND'; end if;
  return jsonb_build_object(
    'id', v_location.id,
    'name', v_location.name,
    'isArchived', v_location.is_archived
  );
end;
$$;

create or replace function public.archive_location(p_location_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_location public.locations;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if p_location_id is null then raise exception using message = 'INVALID_INPUT'; end if;

  update public.locations
  set is_archived = true, updated_at = now()
  where id = p_location_id and user_id = v_user
  returning * into v_location;

  if v_location.id is null then raise exception using message = 'LOCATION_NOT_FOUND'; end if;
  return jsonb_build_object(
    'id', v_location.id,
    'name', v_location.name,
    'isArchived', v_location.is_archived
  );
end;
$$;

revoke all on function public.create_location(text) from public, anon, authenticated;
revoke all on function public.rename_location(uuid, text) from public, anon, authenticated;
revoke all on function public.archive_location(uuid) from public, anon, authenticated;
grant execute on function public.create_location(text) to authenticated;
grant execute on function public.rename_location(uuid, text) to authenticated;
grant execute on function public.archive_location(uuid) to authenticated;
