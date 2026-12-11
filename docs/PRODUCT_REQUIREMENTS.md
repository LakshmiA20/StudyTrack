# Product Requirements --- StudyTrack

## 1. Product vision

StudyTrack helps students understand how they spend their study time. It
captures user-declared study sessions, separates focused work from
breaks, and turns that history into useful daily, weekly, and monthly
insights.

It must not pretend that a running timer proves attention or learning.
V1 is transparent manual tracking. More advanced activity assistance may
be explored later with explicit consent.

## 2. Target users

Students who want to: - Build a consistent study routine. - Track time
by subject and topic. - Understand where they study most effectively. -
Review focus ratings and patterns. - Compare daily and weekly progress
against a goal.

## 3. V1 scope

### Authentication

-   Sign up, sign in, sign out.
-   Protected application routes.
-   Each user sees only their own records.
-   Profile includes display name, timezone, and daily goal.
-   Handle expired sessions and auth callback safely.

### Study session lifecycle

-   Start a session with subject, optional topic, and location.
-   Capture start timestamp automatically.
-   Show a live elapsed timer.
-   Pause a focus block and ask for a self-reported focus rating (1--5),
    with optional note.
-   Resume to create a new focus block after closing the break.
-   End a session while active or paused.
-   Capture end timestamp automatically.
-   Recover an open session after refresh or reopening the browser.
-   Allow one open session per user.
-   Handle duplicate clicks, network retries, device sleep, and stale
    sessions gracefully.

### Subject and topic

-   User can create, rename, archive, and manage subjects.
-   Topic is associated with a focus segment and subject.
-   Subject-level analytics aggregate all focus segments for that
    subject.
-   Topic is a dimension within a subject, not a separate subject.
-   Prevent cross-user references.

### Location

-   User can create, rename, archive, and manage locations such as Home,
    Hostel, Library.
-   Location is associated with the overall session.
-   Location analytics aggregate focus duration by session location.
-   Do not collect GPS location in V1.

### Analytics

-   Today, this week, this month, and custom date range.
-   Total focused time, break time, session count, average focus-block
    duration.
-   Daily goal progress.
-   Focus time by subject.
-   Focus time by location.
-   Focus-rating distribution and trend.
-   Weekly activity chart.
-   Calendar/heatmap if time permits.
-   Analytics use closed focus segments, not session wall-clock
    duration.
-   Empty states must be honest and useful.

### History

-   List completed and open sessions.
-   Filter by date range, subject, location, and status.
-   Search topic/notes where applicable.
-   View session details and segment timeline.
-   Edit or delete historical records with confirmation and
    authorization.
-   Corrections must preserve valid segment/session invariants and
    auditability where feasible.

### Settings

-   Profile display name.
-   Timezone (default `Asia/Kolkata`).
-   Daily goal in minutes.
-   Subject and location management.
-   Account/session controls.

## 4. V1.1 candidates

Only implement after core lifecycle and analytics are stable: - Study
calendar heatmap. - Session reflection. - CSV export. - Weekly
summary. - Subject colors and custom ordering. - Reminders.

## 5. V2 candidates --- do not implement in V1

-   Optional browser extension or desktop companion for activity
    suggestions.
-   User-controlled distraction timeline.
-   Focus mode / optional website blocking.
-   AI-generated weekly insights.
-   Mobile application using Expo.
-   Local activity classification.

Privacy requirements for any future monitoring: - No screenshots. - No
keystroke recording. - No message/content capture. - No hidden
surveillance. - Explain what is detected versus inferred. - User can
pause, disable, inspect, and delete collected activity. - Browser
inactivity is not automatically classified as distraction.

## 6. UX flows

### Start

1.  User chooses subject.
2.  User optionally enters topic.
3.  User chooses location.
4.  User presses Start.
5.  Backend creates session and first focus segment atomically.
6.  UI displays timer using server-provided start timestamp.

### Pause

1.  User presses Pause.
2.  UI requests rating 1--5 and optional note.
3.  Backend closes focus segment, stores rating/note, opens break
    segment, and marks session paused atomically.
4.  Break duration is not counted as focus time.

### Resume

1.  User presses Resume.
2.  Backend closes break segment, opens a new focus segment, and marks
    session active atomically.
3.  UI timer reflects the new focus block and overall session context
    clearly.

### End

-   If active: close open focus segment and complete session.
-   If paused: close open break segment and complete session.
-   Completed session has no open segment.

## 7. Non-functional requirements

-   Secure multi-user data isolation.
-   Responsive design.
-   Accessible controls and keyboard operation.
-   Good performance on typical student laptops and phones.
-   Resilient refresh/reconnect behavior.
-   Clear errors and recovery guidance.
-   No service-role secret in client bundle.
-   Automated tests for duration math, timezone boundaries, and
    lifecycle transitions.

## 8. V1 acceptance criteria

-   A new user can register and sign in.
-   User can start, pause, rate, resume, and end a session.
-   Refresh does not lose an open session.
-   Two users cannot read or mutate each other's data.
-   Break time is excluded from focus analytics.
-   Subject and location summaries match the underlying focus segments.
-   Analytics boundaries follow the profile timezone.
-   Duplicate transition requests do not create duplicate segments or
    corrupt state.
-   No active/paused session can be created if one already exists.
-   The app is usable on desktop and mobile browser sizes.
