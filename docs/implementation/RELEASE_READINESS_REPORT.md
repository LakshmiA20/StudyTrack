# StudyTrack Release Readiness Report

Updated: 2026-12-15

## Assessment

Overall private-pilot release status: **preview-deployed, production promotion
and final pilot operations remain pending**.

The repository has a passing baseline build, typecheck, lint, and unit test
suite. Public browser behavior and protected-route redirects also work locally.
Authenticated browser acceptance and location-management validation now pass
locally and on preview. Final exact-viewport, Lighthouse, monitoring, and
production evidence remain incomplete.

## Evidence passed

- `pnpm typecheck` passed.
- `pnpm lint` passed with no ESLint warnings or errors.
- `pnpm test` passed with 11 shared tests and 16 web tests.
- `pnpm build` passed and generated all 16 routes.
- Public `/`, `/login`, and `/privacy` routes returned 200 in the browser.
- Protected routes redirected to `/login` without an authenticated session.
- No public-pass console errors or failed application requests were observed.
- Pre-existing `scripts/run-planner-pgtap.ps1` and `a.exe` were preserved.
- Migration 0008 was applied to linked StudyTrack Dev Supabase project
  `ihjoxtdrmlgruhousjhb`.
- Vercel preview deployed successfully:
  `https://studytrack-preview-guzmp92f9-lakshmi20042006-7809s-projects.vercel.app`.
- Preview login, privacy, support, settings, session, dashboard, history, and
  analytics routes were browser-tested.

## Release blockers

1. No verified 360, 390, 768, 1024, 1280, or 1440 viewport journey.
2. No Lighthouse or throttled-mobile performance evidence.
3. Monitoring scope and implementation are unresolved.
4. Pilot-status-page service URL remains `TBD`.
5. Final production promotion is not approved.

## Approved owner decisions

- Retention: delete pilot-account data 30 days after pilot closure.
- Retention owner: Pilot project owner.
- Account deletion: support email or in-app support form; complete within 30 days.
- Deletion owner: Pilot project owner.
- Data export: support email or in-app support form; CSV format; complete within 7 days.
- Export owner: Pilot project owner.
- Support: email; primary owner: Pilot project owner.
- Technical escalation: Application maintainer.
- Initial support response: within 24 hours.
- Incident acknowledgement and user update: within 24 hours.
- Incident communication: email and status page.
- Incident owner and rollback/maintenance owner: Application maintainer.
10. Pilot consent and invitation wording require owner approval.

## Known unsupported capabilities

Do not present these capabilities as available during a pilot:

- History note/rating editing.
- Persistent calendar events.
- Recurring events and reminders.
- Account deletion and export.
- Planned-versus-actual analytics.

These remain backend contract limitations, not unresolved frontend bugs.

## Product-owner recommendations

- Set a short, explicitly approved retention period before onboarding external
  users.
- Define deletion/export request channels and response SLAs.
- Assign one named support owner and one technical escalation owner.
- Prepare an incident communication template and nominate a decision owner.
- Monitor authentication failures, server/request errors, and build health only;
  do not collect invasive activity telemetry.
- Use the existing privacy and pilot operations documents as the source of truth
  until owners replace them with approved decisions.

## Hosted operations performed

- Migration 0008 was applied with explicit confirmation to the linked
  StudyTrack Dev Supabase project.
- A non-protected Vercel preview was deployed for validation.
- No database reset, hosted pgTAP reset, destructive SQL, production promotion,
  commit, or push was performed.
