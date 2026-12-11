# Implementation Plan — StudyTrack V1

## Phase 0 — Contract freeze and test design

Before parallel implementation, the orchestrator approves:

- DECISIONS.md, schema columns/constraints, RLS/grants, signup trigger, and mutation permissions.
- Exact RPC signatures, JSON response shapes, error codes, idempotency behavior, and service interfaces in API_CONTRACTS.md.
- Shared enum names, field names, nullability, timezone boundary semantics, and live analytics rules.
- File ownership and integration boundaries for frontend, backend, database, and QA agents.
- TESTING_STRATEGY.md, including fixtures, concurrency cases, and required CI checks.

Deliverable: frozen contracts and a test matrix. No parallel feature implementation begins before this deliverable is accepted.

## Phase 1 — Foundation

1. Initialize the pnpm workspace and strict TypeScript configuration.
2. Create the Next.js App Router shell, shared packages, validation package, and environment template.
3. Configure Supabase SSR browser/server clients and protected-route auth flow.
4. Implement migrations, signup profile trigger, constraints, indexes, RLS, grants, and RPCs.
5. Generate database types and map them at service boundaries.
6. Add unit, SQL/RLS, and RPC integration fixtures.
7. Verify root build, typecheck, lint, and database tests.

Deliverable: running shell, auth foundation, and tested database contracts.

## Phase 2 — Core lifecycle

Implement start, pause/rate, resume/topic override, end, refresh recovery, permanent delete, and idempotent retry behavior. Add a timestamp-derived timer and clear active/paused/completed states. Exercise duplicate clicks, concurrent transitions, device sleep, and reconnect behavior.

Deliverable: reliable lifecycle with passing RPC, concurrency, and browser E2E tests.

## Phase 3 — Product pages

Implement subject/location/settings management, dashboard, analytics, history list/detail, note/rating editing, and confirmation-based deletion. Use real user data only. Add loading, empty, error, and responsive states.

Deliverable: usable V1 backed by real data and complete analytics contracts.

## Phase 4 — QA and hardening

Run lifecycle, RLS isolation, timezone boundary, DST, midnight, refresh, sleep, offline/retry, accessibility, responsive, and production-configuration checks. Resolve contract deviations and document known limitations.

Deliverable: release candidate with test report.

## Phase 5 — Deployment

Configure production Supabase and Vercel environments, auth redirects, migrations, observability, signup-trigger recovery, and rollback documentation. Smoke-test signup, profile creation, lifecycle, analytics, history, deletion, and isolation.

## Prioritization

P0: auth, profile, subjects, optional locations, lifecycle, idempotency, focus/break separation, refresh recovery, history, core analytics, RLS, and tests.

P1: heatmap, export, weekly summary, reminders, subject colors/order, and richer customization.

Later: mobile client, activity assistant, website blocking, and AI insights.
