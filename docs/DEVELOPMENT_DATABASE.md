# StudyTrack Development Database Validation

Docker and the Supabase CLI are required for local pgTAP and migration execution. When they are unavailable, use a separate hosted Supabase development project. Never use production credentials or data.

## Hosted development setup

1. Create a new Supabase project explicitly named for development, such as studytrack-dev.
2. Keep the project ref, URL, anon key, and test-user credentials separate from production.
3. Copy the project URL and anon key into a local, uncommitted environment file:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY
4. Create a dedicated test account in the development project and set:
   - STUDYTRACK_TEST_EMAIL
   - STUDYTRACK_TEST_PASSWORD
   - STUDYTRACK_TEST_SUBJECT_ID
   - STUDYTRACK_TEST_SESSION_ID when running the end/concurrency test against a prepared session.
5. Apply supabase/migrations/0001_initial.sql in the SQL editor, then supabase/migrations/0002_backend_hardening.sql. Execute them in order and stop on any error.
6. Verify tables, indexes, constraints, RLS, triggers, function signatures, and grants in the Supabase dashboard.
7. Run the pgTAP script from supabase/tests/001_backend_hardening.sql if the pgTAP extension is enabled for the development project. Otherwise run its equivalent structural queries in the SQL editor and record that pgTAP itself was unavailable.
8. Run the authenticated integration tests with the environment variables above.

## Safety rules

- Do not place hosted credentials in committed files.
- Do not point tests at a production project.
- Do not use production rows as fixtures.
- Use disposable development users and subjects.
- Delete the development project or its fixtures when no longer needed.

## Local setup when Docker becomes available

Install the Supabase CLI, run supabase start, apply supabase db reset, then run the pgTAP and integration test commands. The local database must be reset from migrations before every clean validation run.

