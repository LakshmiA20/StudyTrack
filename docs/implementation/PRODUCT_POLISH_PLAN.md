# StudyTrack Product Polish Implementation Plan

## Product direction

StudyTrack should feel like a focused, premium study product rather than a
collection of pages around a timer.

> Your personal study operating system: plan what matters, focus on it, and
> understand your progress.

This plan improves product quality without adding payments, subscriptions,
advertising, or unsupported backend capabilities.

## Product quality goals

- Calm but energetic visual identity.
- Clear primary actions on every screen.
- Consistent typography, spacing, controls, cards, charts, and feedback.
- Fast, responsive, accessible behavior on desktop and mobile.
- Accurate, explainable metrics based only on real data.
- Reliable lifecycle behavior through the existing secured RPCs.

## Phase 1 — Establish the shared design system

### Work

1. Audit existing colors, typography, spacing, borders, shadows, radii, and
   breakpoints.
2. Define shared CSS/design tokens for surfaces, text, accents, states, focus,
   spacing, and control heights.
3. Normalize the application font stack and responsive type scale.
4. Create or consolidate reusable components:
   - Button
   - Card
   - PageHeader
   - StatCard
   - Badge
   - ProgressBar
   - Tabs
   - Modal
   - EmptyState
   - LoadingState
   - ErrorState
   - SegmentTimeline
5. Document component usage and accessibility expectations.

### Acceptance criteria

- Routes no longer define conflicting versions of the same control.
- Buttons, inputs, cards, headings, and page containers share predictable
  sizing and spacing.
- Focus states are visible and keyboard-accessible.

## Phase 2 — Improve the primary daily journey

### Journey

`Dashboard → choose subject → start focus → pause/resume → end → review result`

### Work

1. Make one primary action visually obvious on each relevant page.
2. Improve subject selection and selected-subject context.
3. Make focus and break states unmistakable.
4. Add consistent pending, success, retry, and failure feedback.
5. Preserve session state during refresh and transient network failures.
6. Make destructive actions explicit and recoverable.

### Acceptance criteria

- A new user can complete the daily journey without guessing what to click.
- Duplicate actions are prevented while requests are pending.
- Errors explain what happened and what the user can do next.

## Phase 3 — Redesign the dashboard

### Work

Make the dashboard answer immediately:

1. What should I study now?
2. How much have I completed today?
3. Am I building consistency?

Use real data for:

- Today’s focus progress.
- Active session state.
- Next planner task.
- Recent activity.
- Weekly consistency.
- Subject distribution.

Add clear empty states for new accounts and incomplete data. Do not create fake
metrics or motivational claims unsupported by the database.

### Acceptance criteria

- Important information is visible without excessive scrolling.
- The active session and next action are immediately identifiable.
- Dashboard loading does not cause major layout shifts.

## Phase 4 — Upgrade the session workspace

### Work

1. Give the timer a focused, distraction-free layout.
2. Keep subject, topic, focus/break state, and session status visible.
3. Add keyboard-friendly lifecycle controls.
4. Add timestamp-based refresh recovery.
5. Add clear end-session review behavior.
6. Use calm, purposeful transitions for state changes.
7. Keep all mutations routed through existing lifecycle RPCs.

### Acceptance criteria

- Active, paused, and completed states are visually distinct.
- Displayed time remains correct after refresh, sleep, and delayed requests.
- No client-side timer becomes the source of truth.

## Phase 5 — Make planner and calendar feel connected

### Work

1. Use consistent subject colors and labels across planner and calendar.
2. Improve task priority, completion, overdue, and empty states.
3. Keep calendar filters, search, and selected-day details responsive.
4. Show the next relevant task on the dashboard.
5. Avoid presenting unsupported recurring events, reminders, or persistent
   calendar events as available features.

### Acceptance criteria

- Planner, dashboard, and calendar show consistent data and terminology.
- Completing or filtering a task updates the visible UI correctly.
- Unsupported calendar capabilities are not represented by inactive controls.

## Phase 6 — Make analytics understandable

### Work

1. Standardize chart containers, legends, tooltips, colors, and empty states.
2. Explain focus time, break time, elapsed session time, and ratings in plain
   language.
3. Support daily, weekly, and monthly views using profile timezone boundaries.
4. Improve subject and location breakdown presentation where data exists.
5. Handle loading, errors, partial data, and zero-data periods consistently.

### Acceptance criteria

- Every chart answers a clear user question.
- No chart implies unsupported conclusions.
- Analytics remain readable on mobile without horizontal scrolling.

## Phase 7 — Make history trustworthy

### Work

1. Improve chronological session presentation and grouping.
2. Standardize search, subject, location, and date filters.
3. Improve session detail presentation with a focus/break timeline.
4. Display topics, ratings, notes, and timestamps consistently.
5. Keep delete confirmation and ownership behavior explicit.
6. Do not add editing controls until approved backend mutation contracts exist.

### Acceptance criteria

- Users can find and understand a previous session quickly.
- Filters change the displayed data and have clear reset behavior.
- Incomplete or unavailable fields are represented honestly.

## Phase 8 — Settings and account confidence

### Work

1. Normalize settings form controls and validation messages.
2. Make timezone and daily-goal changes clear and safe.
3. Show saved, pending, and failed states consistently.
4. Verify sign-out and expired-session behavior.
5. Document account deletion, privacy, and data-retention behavior before a
   public pilot.

### Acceptance criteria

- Users know whether a setting was saved.
- Timezone changes do not silently misrepresent historical periods.
- Authentication failure states provide a clear recovery path.

## Phase 9 — Responsive and accessibility pass

### Required viewports

- 360px mobile.
- 390px mobile.
- 768px tablet.
- 1024px tablet/laptop.
- 1280px desktop.
- 1440px desktop.

### Work

1. Remove horizontal overflow, clipping, and overlapping controls.
2. Ensure touch targets are comfortable on mobile.
3. Verify keyboard navigation for menus, dialogs, tabs, forms, filters, and
   lifecycle controls.
4. Add accessible names and descriptions to icon-only controls.
5. Add useful status announcements for timer and request changes.
6. Check contrast, focus visibility, and reduced-motion behavior.

### Acceptance criteria

- Core journeys work at every required viewport.
- No critical control depends on hover alone.
- Keyboard users can complete the primary daily journey.

## Phase 10 — Performance and perceived speed

### Work

1. Measure route load time, JavaScript size, CSS size, request waterfalls, and
   layout shift before changing implementation.
2. Remove duplicate profile, subject, session, planner, and analytics requests.
3. Parallelize independent server reads where safe.
4. Keep critical content server-rendered where appropriate.
5. Lazy-load heavy charts only when measurement shows a benefit.
6. Add layout-stable loading skeletons.
7. Re-test with a throttled mobile connection.

### Acceptance criteria

- The interface remains responsive while data loads.
- No avoidable request blocks the primary journey.
- Performance changes do not alter data meaning or authorization boundaries.

## Phase 11 — Validation and release gate

### Automated checks

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

### Browser checks

Using a dedicated test account:

1. Landing page navigation and mobile menu.
2. Authentication and sign-out.
3. Profile setup and settings save/error states.
4. Subject selection.
5. Start, pause, resume, end, and retry session flows.
6. Refresh during active and paused sessions.
7. Dashboard, planner, calendar, analytics, and history.
8. Search and filters.
9. Delete confirmation and ownership isolation.
10. Desktop and mobile layouts.
11. Browser console errors and failed application requests.

### Release criteria

- All visible controls work or are clearly unavailable.
- Loading, empty, success, and error states are consistent.
- Core flows pass twice after a fresh browser reload.
- No database migration, hosted test, or deployment is performed without
  explicit authorization.
- Remaining limitations are documented before inviting pilot users.

## Implementation order

1. Shared design tokens and reusable primitives.
2. Primary daily journey and session workspace.
3. Dashboard and planner/calendar consistency.
4. Analytics and history polish.
5. Settings, authentication, and account confidence.
6. Responsive and accessibility audit.
7. Measured performance work.
8. Full automated and browser validation.

## Reporting format per phase

Report:

- User-facing behavior delivered.
- Files changed.
- Contracts and assumptions used.
- Tests and commands actually run.
- Browser viewports and flows checked.
- Warnings, limitations, and blockers.
- Database/hosted operations performed, if any.
- Commit and push status.
