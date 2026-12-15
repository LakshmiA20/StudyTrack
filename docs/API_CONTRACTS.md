# API and Domain Contracts — StudyTrack V1

These contracts are normative. RPCs return JSON objects with stable keys; services map database snake_case fields to camelCase domain objects.

## Domain values

SessionStatus: active | paused | completed.
SegmentType: focus | break.
FocusRating: integer 1 through 5.
LifecycleOperation: start | pause | resume | end | delete.
IDs are UUID strings. Timestamps are ISO-8601 UTC strings. Timezones are supported IANA identifiers.

## Lifecycle RPC signatures

All functions derive ownership from auth.uid(), lock the relevant user/session rows, validate state, and execute as one transaction.

- start_study_session(p_idempotency_key text, p_subject_id uuid, p_topic text default null, p_location_id uuid default null) returns jsonb
- pause_study_session(p_idempotency_key text, p_session_id uuid, p_focus_rating smallint, p_notes text default null) returns jsonb
- resume_study_session(p_idempotency_key text, p_session_id uuid, p_topic text default null) returns jsonb
- end_study_session(p_idempotency_key text, p_session_id uuid, p_notes text default null) returns jsonb
- delete_study_session(p_idempotency_key text, p_session_id uuid) returns jsonb

Start creates an active session and one open focus segment. Pause closes focus, stores rating/note, creates one open break, and pauses the session. Resume closes the break and creates a focus segment using the previous subject and either the supplied topic or previous topic. End closes the open segment and completes the session. Delete permanently deletes an owned session and its segments.

## Exact successful JSON response

Every lifecycle RPC returns an object with exactly these logical fields:

- operation: LifecycleOperation
- idempotencyKey: string
- replayed: boolean
- session: Session
- affectedSegments: Segment[]

Session fields: id, userId, locationId, status, startedAt, endedAt, notes, createdAt, updatedAt.

Segment fields: id, sessionId, userId, subjectId, segmentType, topic, startedAt, endedAt, focusRating, notes, createdAt, updatedAt.

A replay with the same key returns the stored original response with replayed true and performs no mutation. A key reused with different operation arguments returns IDEMPOTENCY_KEY_REUSED.

## Standard errors

Service errors have code, safe message, and optional field metadata. Codes are:

UNAUTHORIZED, PROFILE_NOT_FOUND, INVALID_INPUT, INVALID_TIMEZONE, SESSION_ALREADY_OPEN, SESSION_NOT_FOUND, SESSION_NOT_ACTIVE, SESSION_NOT_PAUSED, SESSION_ALREADY_COMPLETED, SUBJECT_NOT_FOUND, SUBJECT_ARCHIVED, LOCATION_NOT_FOUND, LOCATION_ARCHIVED, INVALID_FOCUS_RATING, INVALID_SEGMENT_STATE, IDEMPOTENCY_KEY_REUSED, IDEMPOTENCY_KEY_INVALID, CONFLICT, RATE_LIMITED, INTERNAL_ERROR.

Raw database errors are never shown to users.

## Service-layer interfaces

Session service: start(subjectId, topic, locationId, idempotencyKey), pause(sessionId, focusRating, notes, idempotencyKey), resume(sessionId, optional topic, idempotencyKey), end(sessionId, notes, idempotencyKey), delete(sessionId, idempotencyKey), and getOpen().

Subject service: list, create, rename, archive. `create_subject(p_name text, p_color text default null) returns jsonb` is an authenticated SECURITY DEFINER RPC; it derives ownership from `auth.uid()`, normalizes names with `lower(btrim(name))`, and returns `{ id, name, color, isArchived }`.
Location service: list, create, rename, archive. Migration 0008 provides
`create_location(p_name text)`, `rename_location(p_location_id uuid, p_name text)`,
and `archive_location(p_location_id uuid)` as authenticated SECURITY DEFINER RPCs.
Each derives ownership from `auth.uid()`, validates nonblank 100-character
names, and returns `{ id, name, isArchived }`.
Settings service: getProfile, updateProfile(displayName, timezone, dailyGoalMinutes), repairProfile.
History service: list(filter), updateNotesOrRating(sessionId, segmentId, notes, focusRating).

All services return typed results and validate inputs at the boundary. History editing cannot change timestamps, subjects, topics, statuses, or segment structure.

## Analytics response

AnalyticsResponse contains:

- range: startDate, endDate, timezone
- totals: focusMinutes, breakMinutes, sessionCount, averageFocusBlockMinutes nullable
- goal: goalMinutes, focusedMinutes, progressRatio, includesLiveFocus
- bySubject: array of subjectId, subjectName, focusMinutes
- byLocation: array of locationId nullable, locationName nullable, focusMinutes
- ratings: distribution of rating/count, average nullable, trend of date/average nullable
- daily: array of date, focusMinutes, breakMinutes, sessionCount

Analytics split segment durations at local calendar boundaries in the profile timezone. Historical totals use closed segments only. Live goal progress is calculated only for a single local day; it may include the open focus segment and sets includesLiveFocus to true. Multi-day and custom-range responses keep goal progress at zero rather than comparing against one daily target.

## History and settings structures

HistoryFilter contains startDate, endDate, optional subjectId, locationId, status, search, page, and pageSize. Date filters are local profile dates using an inclusive-start/exclusive-end interval.

HistoryItem contains session, segments, focusMinutes, and breakMinutes. HistoryPage contains items, page, pageSize, and total.

Profile contains id, displayName nullable, timezone, and dailyGoalMinutes. Subject contains id, name, color nullable, and isArchived. Location contains id, name, and isArchived.

Account deletion is outside V1.

## Service method signatures

The service layer exposes these exact logical methods (transport details are implementation-specific):

- SessionService.start(input: { idempotencyKey: string; subjectId: string; topic?: string | null; locationId?: string | null }): Promise<LifecycleResult>
- SessionService.pause(input: { idempotencyKey: string; sessionId: string; focusRating: FocusRating; notes?: string | null }): Promise<LifecycleResult>
- SessionService.resume(input: { idempotencyKey: string; sessionId: string; topic?: string | null }): Promise<LifecycleResult>
- SessionService.end(input: { idempotencyKey: string; sessionId: string; notes?: string | null }): Promise<LifecycleResult>
- SessionService.delete(input: { idempotencyKey: string; sessionId: string }): Promise<LifecycleResult>
- SessionService.getOpen(): Promise<{ session: Session; segments: Segment[] } | null>
- SubjectService.list(): Promise<Subject[]>; SubjectService.create(input: SubjectInput): Promise<Subject>; SubjectService.rename(id: string, input: SubjectInput): Promise<Subject>; SubjectService.archive(id: string): Promise<Subject>
- LocationService.list(): Promise<Location[]>; LocationService.create(input: LocationInput): Promise<Location>; LocationService.rename(id: string, input: LocationInput): Promise<Location>; LocationService.archive(id: string): Promise<Location>
- SettingsService.getProfile(): Promise<Profile>; SettingsService.updateProfile(input: ProfileUpdate): Promise<Profile>; SettingsService.repairProfile(): Promise<Profile>
- HistoryService.list(filter: HistoryFilter): Promise<HistoryPage>; HistoryService.updateNotesOrRating(input: HistoryUpdate): Promise<HistoryItem>

SubjectInput is name plus optional color. LocationInput is name. ProfileUpdate contains optional displayName, timezone, and dailyGoalMinutes. HistoryUpdate contains sessionId, optional segmentId, and optional notes/focusRating.

## Planner and goal contracts

Migrations 0006 and 0007 add user-owned `study_goals`, `study_goal_revisions`, `study_tasks`, and server-only `study_task_idempotency`. Planner tables are RLS protected. Browser roles can read only their own goals, revisions, and tasks; all planner mutations use authenticated SECURITY DEFINER RPCs.

The week starts on Monday (ISO week). `upsert_study_goal` accepts only the current local day or current local Monday, calculated from the authenticated profile timezone. Historical and future periods are read-only; target changes for the current period append a revision row.

RPC signatures:

- `upsert_study_goal(p_period_type text, p_period_start date, p_target_minutes integer) returns jsonb`
- `create_study_task(p_idempotency_key text, p_title text, p_description text default null, p_subject_id uuid default null, p_topic text default null, p_estimated_minutes integer default 30, p_due_at timestamptz default null, p_priority text default 'medium') returns jsonb`
- `update_study_task(p_task_id uuid, p_title text, p_description text default null, p_subject_id uuid default null, p_topic text default null, p_estimated_minutes integer default 30, p_due_at timestamptz default null, p_priority text default 'medium', p_status text default 'pending') returns jsonb`
- `set_study_task_status(p_task_id uuid, p_status text) returns jsonb`
- `delete_study_task(p_task_id uuid) returns jsonb`

Goal and task response objects use these exact camelCase fields:

```json
{
  "id": "uuid",
  "userId": "uuid",
  "periodType": "daily | weekly",
  "periodStart": "YYYY-MM-DD",
  "targetMinutes": 300,
  "createdAt": "ISO-8601 UTC",
  "updatedAt": "ISO-8601 UTC"
}
```

```json
{
  "id": "uuid",
  "userId": "uuid",
  "subjectId": "uuid | null",
  "title": "string",
  "description": "string | null",
  "topic": "string | null",
  "estimatedMinutes": 30,
  "dueAt": "ISO-8601 UTC | null",
  "priority": "low | medium | high",
  "status": "pending | in_progress | completed",
  "createdAt": "ISO-8601 UTC",
  "updatedAt": "ISO-8601 UTC",
  "completedAt": "ISO-8601 UTC | null",
  "replayed": false,
  "taskDeleted": false
}
```

`delete_study_task` returns `{ "deleted": true, "task": Task }` on the first delete and `{ "deleted": false, "task": null }` when the task is already absent or not owned by the caller.

Task creation requires an idempotency key 16–200 characters long. Keys are scoped to the authenticated user. The same key and canonical payload return the original task; the same key with a different payload returns `IDEMPOTENCY_KEY_REUSED`. Concurrent identical requests are serialized by the authenticated profile lock.

The web client canonicalizes the validated create payload before associating a key. It retains the key for an unchanged retry, invalidates it when any submitted field changes, and clears it after success.

Task-create responses include `replayed: boolean` and `taskDeleted: boolean`. The first successful response has both values set to `false`. If the original task is later deleted, replaying the same request returns the immutable original task snapshot with `replayed: true` and `taskDeleted: true`; no replacement task is created. Idempotency records and response snapshots survive task deletion and remain isolated by user.

Standard planner errors are `UNAUTHORIZED`, `PROFILE_NOT_FOUND`, `INVALID_TIMEZONE`, `INVALID_INPUT`, `INVALID_IDEMPOTENCY_KEY`, `GOAL_PERIOD_NOT_CURRENT`, `SUBJECT_NOT_FOUND`, `TASK_NOT_FOUND`, and `IDEMPOTENCY_KEY_REUSED`.

Task actual focus duration is intentionally not reported because no reliable task-to-segment foreign key exists in V1. Break time is never task focus time.
## Backend hardening behavior

Idempotency keys are rejected when null, blank, shorter than 16 characters, or longer than 200 characters. Hashes are canonical SHA-256 hashes of normalized JSON arguments. Lifecycle RPCs check before and after acquiring the per-user lock.

The backend also exposes update_profile(p_display_name text, p_timezone text, p_daily_goal_minutes integer) returning a Profile JSON object, and repair_profile() returning the existing or newly-created default Profile. Unsupported IANA timezones and invalid goals are rejected.
