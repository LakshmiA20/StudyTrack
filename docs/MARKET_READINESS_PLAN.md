# StudyTrack Market-Readiness Plan

This plan makes StudyTrack dependable, useful, and launch-ready without adding
payments, subscriptions, advertising, or other monetization features.

The goal is a trustworthy study product that a real student can use every day
without losing data, misunderstanding metrics, or getting stuck in a broken
flow.

## Definition of market-ready

StudyTrack is ready for a public pilot when:

- A new user can sign in, configure a profile, choose a subject, run a session,
  pause/resume/end it, and see the result in the dashboard and history.
- Refreshes, mobile layouts, timezone boundaries, and network failures do not
  corrupt or misrepresent session state.
- Every visible control has a real, accessible behavior or is clearly marked as
  unavailable.
- Analytics use only real data and clearly distinguish focus time, breaks, and
  session elapsed time.
- RLS, ownership checks, lifecycle RPCs, and secret handling remain intact.
- The application passes automated checks and a repeatable browser acceptance
  checklist on desktop and mobile.
- Privacy, account deletion, data export expectations, support contact, and
  known limitations are documented before inviting external users.

## Working rules

1. Treat `AGENTS.md` as the engineering constitution.
2. Read the relevant product, architecture, database, API, design, and testing
   documents before changing behavior.
3. Use the existing secured RPCs for lifecycle and planner mutations. Never
   mutate lifecycle tables directly from browser code.
4. Do not invent data, metrics, RPCs, schema fields, or calendar capabilities.
5. Do not modify or deploy migrations without an explicitly reviewed backend
   contract and authorization.
6. Preserve the existing `scripts/run-planner-pgtap.ps1` modification.
7. Complete each work item through Understand → Plan → Implement → Validate →
   Review → Deliver.

## Phase 0 — Baseline and scope lock

### Steps

1. Record the current branch, working-tree changes, package versions, and
   deployed migration level.
2. Read `docs/PRODUCT_REQUIREMENTS.md`, `docs/ARCHITECTURE.md`,
   `docs/DATABASE_SCHEMA.md`, `docs/API_CONTRACTS.md`, `docs/DESIGN_SYSTEM.md`,
   and `docs/TESTING_STRATEGY.md`.
3. Inventory every route, page, form, button, link, service, RPC call, loading
   state, empty state, and error state.
4. Create a defect list with severity, reproduction steps, owner, affected
   files, and acceptance criteria.
5. Freeze the public pilot scope: authentication, profile, subjects, sessions,
   dashboard, planner, calendar, analytics, history, and settings.

### Exit criteria

- No undocumented feature is treated as required.
- All known backend gaps are listed separately from frontend defects.
- No unrelated refactoring is included in the work plan.

## Phase 1 — Reliability and data safety

### Steps

1. Verify authentication redirects, callback handling, sign-out, session
   refresh, and expired-session behavior.
2. Verify the timer derives visible elapsed time from authoritative timestamps
   and rehydrates active and paused sessions after refresh.
3. Test duplicate clicks, retry behavior, idempotency-key reuse, and concurrent
   lifecycle actions.
4. Add clear error recovery for network failures without clearing known local
   session state.
5. Verify dashboard, history, analytics, and planner handle loading, empty,
   partial, and failed responses.
6. Confirm no service-role key, database password, or privileged client enters
   browser bundles.

### Exit criteria

- No data-loss path exists for refresh, retry, navigation, or a transient
  request failure.
- Lifecycle actions remain atomic and ownership-protected.
- Error messages explain the next safe user action.

## Phase 2 — Core user journey polish

### Primary journey

`Landing page → sign in → profile setup → subject selection → start focus →
pause/resume → end → review dashboard/history`

### Steps

1. Make the first-run path obvious and short.
2. Add useful onboarding guidance without creating fake records or sample
   metrics in the user’s account.
3. Improve subject selection, selected-subject visibility, and validation.
4. Make the active-session state visually unmistakable, including focus versus
   break status.
5. Improve history detail so users can understand segments, topics, ratings,
   notes, and timestamps.
6. Ensure planner tasks and calendar deadlines use consistent subject names,
   dates, and timezone presentation.
7. Add confirmation and recovery behavior for destructive actions.

### Exit criteria

- A first-time user can complete the primary journey without documentation.
- Every state has a clear next action.
- Mobile users can complete the same journey with touch-friendly controls.

## Phase 3 — Responsive and accessible interface

### Steps

1. Test at 360px, 390px, 768px, 1024px, 1280px, and 1440px widths.
2. Remove horizontal overflow, clipped text, overlapping controls, and fixed
   desktop assumptions.
3. Normalize typography, spacing, borders, shadows, colors, and focus states
   through shared design tokens.
4. Check keyboard navigation for menus, dialogs, forms, tabs, filters, and
   lifecycle controls.
5. Add accessible names, labels, descriptions, and useful live-region updates
   for timer and request status changes.
6. Check contrast and reduced-motion behavior.

### Exit criteria

- No critical route is unusable at supported viewport sizes.
- Keyboard and screen-reader users can identify and operate core controls.
- Visual changes preserve the existing StudyTrack product identity.

## Phase 4 — Performance and perceived speed

### Steps

1. Measure route load time, JavaScript size, CSS size, image weight, and API
   request waterfalls before optimizing.
2. Keep server rendering and data fetching where they reduce client work.
3. Lazy-load only genuinely non-critical charts or heavy interactive sections.
4. Avoid duplicate profile, subject, session, and analytics requests.
5. Add stable loading skeletons for slow data regions and prevent layout shift.
6. Review Supabase query columns, filters, indexes, and pagination without
   bypassing RLS or changing contracts casually.
7. Re-test cold load and repeat navigation on a throttled mobile connection.

### Exit criteria

- No avoidable request waterfall blocks the primary journey.
- The page remains responsive while analytics and history data load.
- Optimizations do not change displayed meaning or source-of-truth rules.

## Phase 5 — Feature completeness without scope creep

Implement only capabilities supported by approved contracts.

### Prioritized improvements

1. Profile timezone and daily-goal editing using the existing profile contract.
2. Better subject organization only if safe subject-management RPCs exist.
3. Supported history note/rating editing only if an approved mutation contract
   exists.
4. Better analytics explanations: focus time, break time, ratings, and empty
   ranges.
5. Calendar improvements using existing planner task data until a separate
   calendar-event contract is approved.
6. Export, reminders, recurring plans, or advanced scheduling only after their
   data model, privacy behavior, and authorization rules are reviewed.

### Exit criteria

- Every implemented feature has a documented contract, tests, and honest empty
  or unavailable behavior.
- Deferred features are visible in the backlog rather than represented by
  inactive controls.

## Phase 6 — Quality assurance and pilot readiness

### Automated validation

Run the existing workspace commands:

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Add targeted tests for each fix, including timer calculations, timezone
boundaries, filters, idempotent retries, error recovery, and responsive
component behavior where practical.

### Browser acceptance checklist

Test with a dedicated non-personal account:

1. Sign up/sign in and sign out.
2. Complete first-run profile setup.
3. Create or select a subject.
4. Start, pause, resume, and end a session.
5. Refresh during active and paused states.
6. Retry a failed request and double-click lifecycle actions.
7. Verify dashboard, analytics, history, planner, calendar, and settings.
8. Filter and search history and planner data.
9. Confirm deletion warnings and ownership isolation.
10. Repeat the core journey on mobile and desktop viewports.
11. Check browser console errors and failed application requests.

### Exit criteria

- All automated checks have actual recorded results.
- All critical browser flows pass twice, including after a fresh reload.
- Known limitations are documented and do not mislead users.

## Phase 7 — Privacy, support, and launch operations

### Steps

1. Publish a plain-language privacy notice describing stored profile, session,
   planner, and analytics data.
2. Document account deletion and data-retention behavior.
3. Provide a support/contact path and a reproducible bug-report template.
4. Add an in-app feedback entry point that does not expose secrets or private
   database details.
5. Define incident handling for authentication failures, data inconsistency,
   and service outages.
6. Add uptime/error monitoring without collecting invasive study behavior.
7. Prepare a small private pilot with consent, a feedback form, and a rollback
   plan.

### Exit criteria

- Users understand what data is stored and how to request help or deletion.
- The team can detect, investigate, communicate, and recover from a failure.
- Pilot feedback can be converted into prioritized product work.

## Suggested implementation order

1. Fix broken routes, buttons, forms, and protected-route behavior.
2. Stabilize timer, refresh recovery, retries, and error handling.
3. Complete the primary student journey on mobile and desktop.
4. Normalize the design system and accessibility behavior.
5. Remove duplicate requests and optimize loading after measuring it.
6. Expand analytics/history/planner only where contracts support the feature.
7. Run full automated and browser acceptance validation.
8. Add privacy, support, monitoring, and pilot documentation.

## Delivery report for every phase

Each phase should end with:

- Goal and user-facing behavior delivered.
- Files changed.
- Contracts or assumptions used.
- Tests and commands actually run.
- Browser viewports and flows checked.
- Known warnings, limitations, and blockers.
- Whether database or hosted operations were performed.
- Commit and push status.

## Current StudyTrack blockers to resolve explicitly

- Location management mutations are not available in the deployed contracts.
- History note/rating mutation support must be confirmed before adding editors.
- Calendar currently derives from planner tasks; persistent calendar events and
  reminders require a reviewed backend contract.
- Planned-versus-actual scheduling analytics require a scheduling model that is
  not currently part of the validated lifecycle schema.

These are product decisions and backend contracts, not reasons to weaken RLS,
invent data, or add placeholder behavior.
