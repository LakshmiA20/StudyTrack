# StudyTrack Browser Acceptance Report

Updated: 2026-12-15

## Environment

- Application: local Next.js development server at `http://localhost:3000`.
- Browser infrastructure: Playwright-backed integrated browser.
- Dedicated test account: not supplied or authorized.
- Hosted database operations: not performed.
- Account creation: not attempted, to avoid creating external hosted data
  without explicit authorization.

## Public browser evidence

| Route | HTTP result | Browser result | Observed |
|---|---|---:|---|
| `/` | 200 | 200 | Landing page and navigation render |
| `/login` | 200 | 200 | Sign-in form and create-account control render |
| `/privacy` | 200 | 200 | Public privacy overview renders |
| `/dashboard` | 200 | Redirected to `/login` | Protected route |
| `/analytics` | 200 | Redirected to `/login` | Protected route |
| `/history` | 200 | Redirected to `/login` | Protected route |
| `/planner` | 200 | Redirected to `/login` | Protected route |
| `/calendar` | 200 | Redirected to `/login` | Protected route |
| `/goals` | 200 | Redirected to `/login` | Protected route |
| `/settings` | 200 | Redirected to `/login` | Protected route |
| `/session` | 200 | Redirected to `/login` | Protected route |

Observed on the public-route pass:

- No browser console errors.
- No failed application requests.
- No horizontal overflow in the available 1800px browser viewport.

## Not completed

The following checklist items require a dedicated authenticated account and
authorized access to the deployed or local Supabase environment:

- Signup and login/logout.
- First-time onboarding.
- Subject creation and selection.
- Study-session start, pause, resume, end, refresh recovery, and retry behavior.
- Dashboard totals and live goal progress.
- Planner create, edit, complete, reopen, and delete operations.
- Calendar month, week, and day views.
- Analytics date ranges and timezone behavior.
- History search, filters, detail, and deletion.
- Profile and settings updates.

## Authenticated browser evidence — 2026-12-15

Using the supplied dedicated Gmail account against the configured Supabase
environment:

- Login succeeded and `/dashboard` opened for the authenticated account.
- Profile settings saved a display name and 180-minute daily goal.
- Subject `Browser QA` was created and appeared in settings, session, planner,
  history, and analytics selectors.
- Session start, pause/rating/note, resume, refresh recovery, and end passed.
- The completed session appeared in History and Dashboard, and included focus,
  break, topic, rating, and note detail.
- Permanent history-session deletion passed with the native confirmation dialog.
- Planner task create, start, complete, reopen, edit, due-date update, and
  permanent deletion were exercised.
- Daily, weekly, and monthly goal/analytics direct URLs returned the expected
  date boundaries.
- Calendar month, week, and day views rendered; an edited planner deadline
  appeared on December 16 in month/week views.
- Direct custom analytics ranges returned real route data.
- Logout returned the browser to `/login`.

Confirmed defect fixed:

- Active-session refresh produced a React hydration mismatch before the fix.
- The timer now starts without a browser-only timestamp and initializes after
  mount. A post-fix active-session reload passed with no hydration or page
  errors.

## Location and deployed-preview evidence — 2026-12-15

Preview URL:
`https://studytrack-preview-guzmp92f9-lakshmi20042006-7809s-projects.vercel.app`

Supabase migration:
- `0008_location_management.sql` applied to linked StudyTrack Dev project
  `ihjoxtdrmlgruhousjhb`.
- Remote migration list confirms migrations 0001 through 0008 are present.

Browser evidence on the preview:
- Login and dashboard loaded with the dedicated test account.
- Location create succeeded.
- Location rename succeeded.
- Location archive succeeded and removed the location from the session selector.
- Existing sessions retained the selected location in session data.
- Dashboard recent sessions showed the location name.
- History showed location filtering and location names.
- Analytics showed the location in the by-location breakdown.
- Privacy and support public routes rendered successfully.

## Responsive evidence

The integrated browser constrained all requested widths to a larger in-browser
viewport (the requested mobile widths resolved between 431px and 488px and
desktop widths resolved through 1781px). It therefore could not produce exact
360px, 390px, 768px, 1024px, 1280px, or 1440px measurements.

Within the measured browser constraints, dashboard, session, planner, calendar,
analytics, history, and settings showed no horizontal overflow. Exact-width
acceptance remains a release blocker.

## Viewport status

The browser integration did not permit exact 360px, 390px, 768px, 1024px,
1280px, or 1440px viewport assertions; its earlier viewport pass was constrained
to a 431px minimum. A full Playwright run must repeat the primary journey at
all required widths and record document width against viewport width.

## Infrastructure blocker

The dedicated test login attempt was made against the Supabase environment
configured in the local application. The server returned `Invalid login
credentials`, so no authenticated session was established.

Before browser acceptance can continue, provide a valid dedicated-account
password or explicitly authorize creating/resetting the test account in the
intended environment. Do not use personal credentials.

The browser produced one failed authentication request (HTTP 400) and a fixed
user-facing `Invalid login credentials` message. No credential value was stored
in repository files or reports.

## No claimed pass

Authenticated market-readiness acceptance is **not passed**. No success is
claimed for lifecycle, data mutation, responsive protected routes,
accessibility interactions, or timezone behavior.
