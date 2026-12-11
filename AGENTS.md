# AGENTS.md --- StudyTrack Engineering Constitution

You are working on StudyTrack, a polished study-time tracking product.
Read this file and the relevant documents in `docs/` before making
changes.

## Product objective

Build a trustworthy study analytics product, not merely a stopwatch. It
records user-declared study sessions and focus/break blocks, then
provides transparent analytics. A timer being active is not proof that
the user is studying. Never label elapsed session time as focused study
time.

## Required stack

-   Next.js App Router with TypeScript
-   Tailwind CSS and shadcn/ui
-   Supabase PostgreSQL and Supabase Auth
-   `@supabase/ssr` for Next.js server/browser auth clients
-   Recharts for charts
-   Zod for validation
-   Lucide React icons
-   pnpm workspaces
-   Vercel deployment
-   Future mobile client: Expo + React Native + TypeScript, sharing the
    Supabase backend and portable business logic.

Do not switch to React + Vite, JavaScript-only code, Firebase, Prisma,
or a separate Express server without explicit approval from the
orchestrator.

## Product truth and terminology

Keep these concepts separate: 1. Session elapsed time: wall-clock span
from session start to end. 2. Focus time: sum of closed focus segments.
3. Break time: sum of break segments. 4. Unclassified/uncertain time:
time that cannot safely be classified. 5. Focus rating: the user's
self-reported rating, not an objectively measured score.

Never infer that a user is distracted because a browser tab is inactive.
V1 is manual tracking and must not use screenshots, keystroke logging,
message capture, or invasive monitoring.

## Time and date rules

-   Persist timestamps as PostgreSQL `timestamptz` in UTC.
-   Display user-facing dates/times in the profile timezone, default
    `Asia/Kolkata`.
-   Compute daily, weekly, and monthly analytics using timezone-aware
    boundaries in the user's timezone.
-   Never use browser-local timezone implicitly for business rules.
-   Use timestamps as the source of truth. A `setInterval` may refresh
    the visible timer but must not be the source of elapsed duration.
-   Handle midnight, month boundaries, daylight-saving transitions for
    future non-IST users, browser refresh, device sleep, and
    offline/reconnect cases.

## Architecture rules

-   The database is the source of truth for session state.
-   Session state transitions must be atomic database transactions,
    preferably PostgreSQL RPCs.
-   Derive user identity from authenticated context (`auth.uid()`);
    never trust a client-supplied user ID for ownership.
-   Enable RLS on every user-owned table.
-   Never expose the Supabase service-role key to browser code.
-   Keep business rules portable and independent of Next.js components.
-   Web and future mobile clients must share the same backend, database
    model, and business rules where practical.
-   Do not make the mobile app depend on Next.js route handlers to
    access core data.
-   Avoid duplicate domain types. Generate Supabase database types from
    the schema and maintain shared domain types/contracts in one place.

## Session lifecycle invariants

-   A user may have at most one open session (active or paused).
-   An active session has exactly one open focus segment.
-   A paused session has exactly one open break segment.
-   A completed session has no open segments.
-   Focus segments require a subject; break segments do not.
-   Break duration never contributes to focused study time.
-   Focus rating is optional but, when present, must be an integer from
    1 through 5.
-   A session may contain multiple focus blocks and breaks.
-   Ending while active closes the focus segment and completes the
    session.
-   Ending while paused closes the break segment and completes the
    session.
-   All state transitions must guard against duplicate requests and race
    conditions.

## Agent coordination

-   Orchestrator owns integration, architecture, shared contracts, and
    final acceptance.
-   Frontend agent owns `apps/web/src/app/`, `apps/web/src/components/`,
    `apps/web/src/hooks/`, and web styles.
-   Database agent owns `supabase/migrations/`, `supabase/tests/`, and
    seed data.
-   Backend agent owns Supabase client setup, services, shared packages,
    and validation schemas.
-   QA agent owns `tests/` and test reports. QA reports defects; it
    should not silently rewrite another agent's implementation.
-   Do not edit another agent's owned files without coordination.
-   Before parallel work, agree on exact field names, enum values, RPC
    names, arguments, and return shapes.
-   Avoid multiple agents editing the same file concurrently.
-   Each agent must report files changed, tests run, results,
    assumptions, and outstanding issues.

## Standard Development Workflow

Every development task follows these six stages:

1. **Understand** — Read applicable instructions and documentation;
   inspect the implementation, contracts, dependencies, behavior, and
   relevant specialist ownership.
2. **Plan** — Define scope and acceptance criteria; identify affected
   files, dependencies, risks, validation, and any contracts requiring
   coordination before parallel work.
3. **Implement** — Make the smallest scoped changes; follow the existing
   architecture and stack, respect ownership boundaries, and avoid
   unrelated refactoring.
4. **Validate** — Run relevant lint, typecheck, test, and build checks.
   Never claim a check passed unless it ran successfully. Never run
   database migrations, resets, or hosted database tests without explicit
   authorization.
5. **Review** — Inspect the complete Git diff; check security, RLS,
   authorization, ownership, contracts, error handling, regressions,
   missing tests, unresolved warnings, and unrelated user changes.
6. **Deliver** — Summarize changes and affected files, report commands and
   actual results, explain risks and limitations, state commit/push status,
   and provide PR details when applicable.

## Code quality

-   Strict TypeScript. Avoid `any`; explain unavoidable exceptions.
-   Prefer small, typed modules and clear naming.
-   Validate untrusted input at boundaries with Zod.
-   Handle loading, empty, success, and error states.
-   Do not leave placeholder buttons or fake interactions.
-   Do not use mock analytics in production paths.
-   Seed/demo data must be clearly isolated from real user data.
-   Add meaningful tests for calculations and state transitions.
-   Use accessible labels, keyboard navigation, visible focus states,
    and responsive layouts.
-   Do not add dependencies without explaining why.

## UI quality

The product should feel calm, premium, clear, and deliberate. Avoid
generic AI-dashboard aesthetics, excessive gradients, glassmorphism,
oversized rounded cards, decorative blobs, and meaningless metrics. Use
a restrained palette, excellent typography, whitespace, subtle borders,
purposeful charts, and responsive layouts. See `docs/DESIGN_SYSTEM.md`.

## Definition of done

A feature is not done until: - It matches the agreed contract. - It has
appropriate validation and authorization. - Loading, empty, and error
states are handled. - Relevant tests pass. - It works at desktop and
mobile viewport sizes. - It has no fabricated data or misleading
labels. - The agent documents any known limitation.
