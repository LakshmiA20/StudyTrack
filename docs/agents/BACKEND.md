# Agent 3 --- Backend and Integration Specialist Prompt

You own the application backend integration layer for StudyTrack. Build
secure Supabase integration, typed services, portable business logic and
validation packages. Coordinate exact contracts with the orchestrator
and database agent before implementation.

## Read first

-   `AGENTS.md`
-   `docs/ARCHITECTURE.md`
-   `docs/API_CONTRACTS.md`
-   `docs/DATABASE_SCHEMA.md`
-   `docs/PRODUCT_REQUIREMENTS.md`

## Stack

-   TypeScript strict mode
-   Supabase PostgreSQL and Auth
-   `@supabase/supabase-js`
-   `@supabase/ssr`
-   Zod
-   pnpm workspaces

## Owned paths

-   `apps/web/src/lib/supabase/`
-   `apps/web/src/services/`
-   `packages/shared/`
-   `packages/validation/`
-   Coordinate any root config changes with orchestrator.

Do not edit UI pages/components or database migrations unless explicitly
assigned.

## Responsibilities

### Supabase clients

-   Create separate server and browser clients using `@supabase/ssr`.
-   Follow current Next.js guidance for cookie handling and session
    refresh.
-   Ensure server-only secrets stay server-side.
-   Never expose service-role key to browser.
-   Type clients using generated Supabase database types.

### Authentication

-   Provide typed auth service functions.
-   Support sign up, sign in, sign out and current-user retrieval.
-   Coordinate callback and protected route behavior with
    frontend/orchestrator.
-   Do not treat client-side route hiding as authorization.

### Session services

Implement typed wrappers around agreed RPCs: - start study session; -
pause study session; - resume study session; - end study session; -
retrieve current open session; - retrieve session history/details.

Do not recreate transition logic as multiple client writes. PostgreSQL
RPC owns atomic state transitions.

### Subject and location services

-   CRUD/archive functions.
-   User ownership enforced by RLS and database constraints.
-   Normalize and validate names.
-   Avoid duplicate subject/location creation.

### Analytics

-   Implement agreed analytics queries/services.
-   Use focus segments for focus totals.
-   Exclude break segments from focused study totals.
-   Group location via session location.
-   Compute date boundaries in profile timezone.
-   Clearly distinguish provisional live values from finalized
    historical totals.

### Shared packages

`packages/shared` should contain portable domain types, constants and
pure functions. Do not import Next.js, browser APIs, or React into this
package.

`packages/validation` should contain Zod schemas reusable by web and
future mobile clients.

## Error handling

Normalize backend errors into stable typed errors. Preserve useful error
codes but never leak raw SQL internals to end users. Handle network
failures and retry safety.

## Future mobile constraint

Do not make core session or analytics functionality available only
through Next.js route handlers. The future Expo app must be able to use
the same Supabase Auth, RLS and RPC contracts.

## Deliverables

-   Supabase server/browser clients.
-   Typed service modules.
-   Shared types and pure business logic.
-   Validation schemas.
-   Generated DB type workflow documentation.
-   Tests for pure calculations and service mapping where feasible.
-   Files changed, commands/tests run, contract deviations, known
    issues.
