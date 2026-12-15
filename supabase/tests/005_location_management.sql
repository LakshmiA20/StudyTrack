begin;

select plan(12);

select has_function('public', 'create_location', array['text'], 'create location RPC exists');
select has_function('public', 'rename_location', array['uuid', 'text'], 'rename location RPC exists');
select has_function('public', 'archive_location', array['uuid'], 'archive location RPC exists');
select ok((select relrowsecurity from pg_class where oid = 'public.locations'::regclass), 'location RLS is enabled');
select ok(has_table_privilege('authenticated', 'public.locations', 'SELECT'), 'authenticated can read locations');
select ok(
  has_function_privilege('authenticated', 'public.create_location(text)', 'EXECUTE'),
  'authenticated can execute create_location'
);
select ok(
  has_function_privilege('authenticated', 'public.rename_location(uuid,text)', 'EXECUTE'),
  'authenticated can execute rename_location'
);
select ok(
  has_function_privilege('authenticated', 'public.archive_location(uuid)', 'EXECUTE'),
  'authenticated can execute archive_location'
);
select ok(
  not has_function_privilege('anon', 'public.create_location(text)', 'EXECUTE'),
  'anonymous cannot execute create_location'
);
select ok(
  not has_function_privilege('anon', 'public.rename_location(uuid,text)', 'EXECUTE'),
  'anonymous cannot execute rename_location'
);
select ok(
  not has_function_privilege('anon', 'public.archive_location(uuid)', 'EXECUTE'),
  'anonymous cannot execute archive_location'
);
select ok(
  not has_table_privilege('authenticated', 'public.locations', 'INSERT')
  and not has_table_privilege('authenticated', 'public.locations', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.locations', 'DELETE'),
  'authenticated cannot directly mutate locations'
);

rollback;
