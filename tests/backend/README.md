# Lifecycle integration fixtures

The integration suite uses a dedicated primary account and a derived secondary account. The service-role key is used only by the setup and cleanup scripts.

Required local variables:

- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are loaded from apps/web/.env.local.
- SUPABASE_SERVICE_ROLE_KEY is required only by setup-lifecycle-fixtures.mjs and cleanup-lifecycle-fixtures.mjs.
- STUDYTRACK_TEST_EMAIL is the dedicated primary test account.
- STUDYTRACK_TEST_PASSWORD is the password for both dedicated test accounts.
- STUDYTRACK_TEST_SUBJECT_ID and STUDYTRACK_TEST_SESSION_ID are non-secret IDs emitted by the setup script.

Existing accounts must already have user_metadata.studytrackDedicatedTestUser set to true. The scripts never mark an existing account as dedicated. An existing unmarked account stops setup or cleanup before any fixture-row mutation.

The setup script creates the marked primary/secondary accounts when absent, creates one prefixed subject for each, and starts the fixture session as the secondary account. It emits only the primary subject ID and secondary session ID.

The setup and cleanup scripts verify both account identities before requesting cleanup. Fixture-row deletion is performed only through the server-only `cleanup_studytrack_test_fixtures(uuid[])` RPC using the service-role client; neither script directly selects from or deletes lifecycle tables. The RPC deletes only sessions containing a focus segment topic beginning with `__studytrack_integration__`, and only unreferenced subjects whose names begin with that prefix. It does not delete accounts.

Run from the workspace root after setting secrets in the current PowerShell session:

    $fixture = node tests/backend/setup-lifecycle-fixtures.mjs | ConvertFrom-Json
    $env:STUDYTRACK_TEST_SUBJECT_ID = $fixture.subjectId
    $env:STUDYTRACK_TEST_SESSION_ID = $fixture.sessionId
    pnpm exec vitest run tests/backend/lifecycle.integration.test.ts
    node tests/backend/cleanup-lifecycle-fixtures.mjs

Never paste the password or service-role key into chat or commit them to the repository.

