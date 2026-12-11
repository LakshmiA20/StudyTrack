# Isolated planner pgTAP validation

`supabase/tests/004_planner_goals.sql` is an 80-assertion transaction-wrapped
test. It creates temporary test identities and subjects, and briefly creates a
failure trigger on `public.study_tasks` to prove rollback behavior. It must not
be run against StudyTrack Dev or any database containing user data.

## Preferred path: local Supabase

The repository includes a guarded runner:

```powershell
pnpm test:planner:pgtap
```

The runner checks that Docker's Linux engine is reachable, starts the local
Supabase stack, resets only that local database from migrations 0001 through
0007, and runs only `004_planner_goals.sql`. A failed test rolls back its own
transaction; the local reset is isolated from every hosted project.

When Docker is unavailable, the runner stops before changing any database.

## Fallback: disposable hosted test project

Create a separate Supabase project specifically for database validation. Do not
link it to StudyTrack Dev, and do not use production credentials or data. Apply
the reviewed migrations to that disposable project through the normal reviewed
deployment process before running the test. Migration application is
intentionally not performed by the runner. Ensure pgTAP is installed in that
project before testing.

After verifying the project reference and database URL, configure the URL only
in the current PowerShell process:

```powershell
$env:STUDYTRACK_PGTAP_DATABASE_URL = '<isolated-test-database-url>'
pnpm test:planner:pgtap -- -Mode hosted -ProjectRef '<isolated-project-ref>' -AllowRemoteIsolatedTest
```

The runner refuses the StudyTrack Dev reference
`ihjoxtdrmlgruhousjhb`, requires an explicit opt-in switch, and never prints or
stores the database URL. The URL must not be committed, placed in `.env` files,
or pasted into chat. The hosted fallback uses `psql` directly, not
`supabase test db`, because the latter runs `pg_prove` in Docker. Confirm that
the isolated project contains migrations 0001–0007 and pgTAP before running the
suite. The SQL test opens a transaction and ends with `ROLLBACK`; the runner
also fails if any `not ok` assertion is returned.

## Current environment

Docker Desktop is installed, but its Linux engine is currently unreachable.
The PostgreSQL client is not installed. Therefore the suite has not been
executed by this change. The static check confirms that the test contains
exactly 80 assertion calls and `select plan(80)`.
