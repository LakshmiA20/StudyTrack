create or replace function public.create_subject(
  p_name text,
  p_color text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_user uuid := auth.uid();
  v_name text := nullif(btrim(p_name), '');
  v_normalized text := lower(nullif(btrim(p_name), ''));
  v_subject public.subjects;
begin
  if v_user is null then raise exception using message = 'UNAUTHORIZED'; end if;
  if v_name is null or length(v_name) > 100 then raise exception using message = 'INVALID_INPUT'; end if;
  insert into public.subjects(user_id, name, normalized_name, color)
  values (v_user, v_name, v_normalized, nullif(btrim(p_color), ''))
  on conflict (user_id, normalized_name) do update
    set name = excluded.name, color = excluded.color, is_archived = false, updated_at = now()
  returning * into v_subject;
  return jsonb_build_object(
    'id', v_subject.id,
    'name', v_subject.name,
    'color', v_subject.color,
    'isArchived', v_subject.is_archived
  );
end;
$$;

revoke all on function public.create_subject(text, text) from public, anon, authenticated;
grant execute on function public.create_subject(text, text) to authenticated;
