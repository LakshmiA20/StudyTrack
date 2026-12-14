# StudyTrack Private Pilot Readiness Checklist

This checklist is for a small, non-monetized private pilot. It does not replace
legal review, security review, or the existing database validation process.

## Product scope

- [ ] Pilot scope is limited to authentication, profile, subjects, sessions,
      dashboard, planner, calendar, analytics, history, and settings.
- [ ] Unsupported location-management, persistent-calendar-event, reminder,
      note-editing, and advanced scheduling features are not presented as
      available.
- [ ] A known-limitations list is shared with pilot users.

## Privacy and account expectations

- [ ] Write a plain-language privacy notice describing profile, session,
      segment, subject, planner, and analytics data that is stored.
- [ ] Confirm the lawful basis and retention expectations with the project
      owner before inviting external users.
- [x] Retention decision recorded: delete pilot-account data 30 days after pilot
      closure. Owner: Pilot project owner.
- [ ] Document how a user requests account deletion.
- [x] Account deletion requests accepted through support email or an in-app
      support form. Completion SLA: within 30 days. Owner: Pilot project owner.
- [ ] Document how a user requests an export of their study data.
- [x] Data export requests accepted through support email or an in-app support
      form. Export format: CSV. SLA: within 7 days. Owner: Pilot project owner.
- [ ] Confirm that service-role credentials exist only in server/fixture
      environments and are absent from browser bundles.
- [ ] Do not collect screenshots, keystrokes, messages, or hidden activity
      telemetry.

## Support and incident handling

- [ ] Provide a support contact or feedback channel.
- [x] Support channel: email. Primary owner: Pilot project owner. Technical
      escalation: Application maintainer. Initial response SLA: within 24 hours.
- [ ] Prepare a bug report template containing route, timestamp, browser,
      timezone, reproduction steps, and a redacted error message.
- [ ] Define who triages authentication failures, incorrect metrics, and data
      consistency reports.
- [x] Incident owner: Application maintainer. Incident acknowledgement and pilot
      user update targets: within 24 hours. Communication: email and status page.
- [ ] Prepare an outage message and a safe recovery procedure.
- [ ] Define how pilot feedback becomes prioritized product work.

## Browser acceptance evidence

Test with a dedicated pilot account and non-production data.

- [ ] Sign in and sign out.
- [ ] Configure timezone and daily goal.
- [ ] Add a subject and select it for a session.
- [ ] Start, pause, resume, and end a session.
- [ ] Refresh during active and paused states.
- [ ] Retry an unchanged failed lifecycle request.
- [ ] Verify dashboard totals and live progress.
- [ ] Create, complete, reopen, edit, and delete planner tasks.
- [ ] Verify calendar month, week, day, search, subject filter, and deadlines.
- [ ] Verify analytics day, week, month, empty, and populated states.
- [ ] Filter history and open session details.
- [ ] Delete a session and verify the confirmation behavior.
- [ ] Verify unauthenticated redirects for every protected route.

## Responsive and accessibility evidence

- [ ] Check 360px and 390px mobile layouts.
- [ ] Check 768px and 1024px tablet layouts.
- [ ] Check 1280px and 1440px desktop layouts.
- [ ] Verify no horizontal scrolling or clipped content.
- [ ] Complete the primary journey with keyboard navigation.
- [ ] Verify visible focus states, accessible names, labels, and status updates.
- [ ] Verify reduced-motion behavior.

## Release validation

Run and record the exact output:

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

- [ ] No database reset, migration, hosted test, or production operation is
      performed as part of browser validation.
- [ ] Browser console errors and failed application requests are reviewed.
- [ ] Remaining warnings and limitations are recorded.
- [ ] Pilot approval is recorded before inviting external users.
