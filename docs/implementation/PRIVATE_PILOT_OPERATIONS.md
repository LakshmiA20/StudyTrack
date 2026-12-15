# StudyTrack Private Pilot Operations

This document turns the market-readiness plan into an explicit pre-pilot
operations checklist. It is intentionally a template: project-owner decisions
must be recorded before external users are invited.

## Required decisions before invitation

- Approved privacy notice URL and reviewer: Pending owner approval.
- Approved privacy notice URL and reviewer: `/privacy`; reviewed by Pilot project owner.
- Data retention period and owner: 30 days after pilot closure; owner: Pilot project owner.
- Account deletion request channel and SLA: Support email and in-app support form; complete within 30 days; owner: Pilot project owner.
- Data export request channel and format: Support email and in-app support form; CSV export within 7 days; owner: Pilot project owner.
- Support contact and escalation owner: Channel: email; primary: Pilot project owner; technical escalation: Application maintainer; initial response within 24 hours.
- Incident communication channel: Email and status page; acknowledgement within 24 hours; user update within 24 hours; owner: Application maintainer.
- Pilot participant consent and onboarding message:
- Rollback/maintenance procedure: Application maintainer owns maintenance and rollback.

## Support intake template

Ask the reporter for:

- Route and approximate timestamp.
- Browser and device.
- Profile timezone.
- Reproduction steps.
- Expected and observed behavior.
- Redacted error text or screenshot, without credentials or private tokens.

Never request passwords, access tokens, service-role keys, database passwords,
or unredacted session cookies.

## Incident triage

1. Confirm whether authentication, data display, or a lifecycle operation is
   affected.
2. Preserve the user-visible error and timestamp without collecting hidden
   study activity.
3. Check application logs and existing ownership/RLS evidence before changing
   data.
4. Communicate scope and safe next steps to affected pilot users.
5. Record the root cause, mitigation, and follow-up regression test.

## Current product limitations to disclose

- Location management mutations are not part of the deployed application
  contract.
- History note/rating editing is not enabled without an approved mutation
  contract.
- Calendar deadlines are derived from planner tasks; persistent events,
  reminders, and recurrence are not available.
- Account deletion and data export are not self-service yet.

## Evidence to attach before pilot approval

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` output.
- Dedicated-account browser acceptance results at mobile and desktop widths.
- Review of browser console errors and failed application requests.
- Confirmation that service-role credentials are absent from browser bundles.
- Owner approval of the privacy notice, support path, and known limitations.
