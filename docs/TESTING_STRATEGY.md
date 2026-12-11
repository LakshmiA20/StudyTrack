# Testing Strategy — StudyTrack V1

Testing follows the architecture boundaries. Tests use deterministic timestamps and explicit profile timezones; no test relies on the machine's local timezone.

## Tooling

- Unit tests: Vitest for shared calculations, schemas, service mapping, and error normalization.
- Database tests: Supabase CLI local database with pgTAP for constraints, RPC behavior, and RLS isolation.
- RPC integration tests: Vitest or the project integration runner against local Supabase with authenticated test users.
- Concurrency tests: parallel database clients/promises issuing identical and conflicting RPC calls.
- Browser E2E: Playwright against the local web app and local Supabase.
- Accessibility: Playwright accessibility assertions using the chosen accessibility integration.
- CI checks: formatting, lint, strict typecheck, database reset/migrations, SQL tests, integration tests, and E2E tests.

## Fixtures

Create at least two users, profiles in `Asia/Kolkata` and a DST-observing IANA timezone, subjects with archived/non-archived states, optional locations, and sessions in every lifecycle state. Use fixed timestamps around midnight, month boundaries, and DST transitions.

## Critical unit cases

- Focus, break, and elapsed durations are calculated separately.
- Open focus duration is included only in live daily goal progress.
- Segment duration is split correctly across local date boundaries.
- DST spring-forward and fall-back boundaries produce correct elapsed durations.
- Invalid ratings, empty names, invalid date ranges, and unsupported timezones are rejected.
- Database snake_case rows map to camelCase domain responses.

## SQL/RLS cases

- A user can read only their own records.
- Cross-user foreign-key references fail.
- Browser roles cannot directly insert, update, or delete lifecycle rows.
- Fixture cleanup is exercised only through the service-role-only `cleanup_studytrack_test_fixtures(uuid[])` function; anonymous and authenticated roles must not execute it.
- Fixture cleanup deletes only prefixed records for users carrying the dedicated-test-user marker and preserves ordinary sessions and subjects.
- Planner pgTAP tests cover Monday-based current-period validation in profile timezones, immutable historical-period behavior, goal revisions, task idempotency, camelCase response contracts, task completion/reopening, predictable delete retries, anonymous denial, cross-user isolation, subject ownership, and direct-write denial.
- Subject and location ownership is enforced on controlled mutations.
- The signup trigger creates exactly one default profile and is safe to retry.
- Constraints reject break subjects/topics/ratings, focus segments without subjects, invalid ratings, invalid timestamps, and invalid session end states.

## RPC integration cases

- Start creates one active session and one open focus segment.
- A second start fails with `SESSION_ALREADY_OPEN`.
- Pause closes focus, stores rating/note, opens break, and sets paused.
- Resume closes break and copies subject/topic; a supplied topic replaces only the next segment topic.
- Resume cannot change subject and cannot run while active.
- End works from active and paused and leaves no open segment.
- Delete permanently removes an owned session and fails for another user's session.
- Reusing the same idempotency key and payload returns the original response without adding rows.
- Reusing a key with a different payload returns `IDEMPOTENCY_KEY_REUSED`.
- Unknown, archived, or foreign subjects/locations return stable errors.

## Concurrency cases

- Two simultaneous starts leave at most one open session.
- Two simultaneous pauses leave exactly one closed focus and one open break, or one successful result plus a stable replay/state error.
- Pause, resume, and end racing on one session never produce multiple open segments or an invalid status/segment combination.
- Multiple retries with the same idempotency key converge on one stored result.

## Browser E2E cases

- Signup creates a profile and reaches a protected dashboard.
- Login, logout, expired-session redirect, and auth callback failure are handled.
- A user can start, pause/rate, resume with an optional topic change, and end.
- Refresh while active or paused recovers the open session and timer.
- A network timeout followed by retry does not duplicate a transition.
- History filters, note/rating edits, and permanent deletion require ownership and confirmation.
- Dashboard goal progress distinguishes live focus from finalized totals.
- Desktop and mobile viewports expose keyboard focus, labels, errors, empty states, and usable controls.

## Required evidence

Each phase reports commands run, test counts, failures, environment assumptions, and known limitations. A release requires all critical cases above to pass or have an explicit approved exception.
## Implemented test files

- supabase/tests/001_backend_hardening.sql contains executable pgTAP migration-contract checks for tables, RLS, indexes, and lifecycle functions.
- supabase/tests/002_fixture_cleanup.sql contains executable pgTAP checks for fixture-cleanup permissions, dedicated-user verification, prefix scoping, cascade cleanup, and ordinary-record protection.
- packages/shared/src/index.test.ts contains executable duration unit tests.
- tests/backend/lifecycle.integration.test.ts contains executable authenticated RPC and direct-mutation tests. It requires a local Supabase project and test-user environment variables; it is skipped when those variables are absent.
- supabase/tests/004_planner_goals.sql contains the 80-assertion planner/goals suite for migrations 0006 and 0007. `tests/backend/planner.integration.test.ts` exercises concurrent identical task and goal requests with separate authenticated clients; task tests clean up in `finally`, and goal concurrency requires `STUDYTRACK_TEST_GOAL_ID` pointing to an existing current goal owned by the dedicated test user.
