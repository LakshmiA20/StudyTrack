# StudyTrack V1 Decisions

This document records the decisions approved before implementation. These decisions are normative; the schema, API contracts, architecture, and implementation plan must remain consistent with them.

## Product and lifecycle

### 1. Location is optional

`study_sessions.location_id` is nullable. A user may start a session without selecting a location.

Rationale: location analytics are useful but should not block the core study flow.

Trade-off: analytics must represent sessions without a location explicitly rather than silently dropping them.

### 2. Resume carries subject and topic forward

Resuming a paused session copies the previous focus segment's subject and topic into the new focus segment. The resume operation may accept an optional replacement topic; the subject remains the copied subject.

Rationale: a session stays associated with the same subject while allowing the user to move between topics.

Trade-off: changing subject during one session is deferred; users must end the session and start another session for a different subject.

### 3. Focus and break segment requirements

Every focus segment requires a subject. Break segments have no subject. Topic is optional and belongs to a focus segment.

Rationale: subject-level analytics remain well-defined and break time cannot be accidentally attributed to a subject.

### 4. RPC-only lifecycle mutations

Start, pause, resume, end, and lifecycle-related deletion/mutation operations go through secured PostgreSQL RPCs. Browser clients must not directly insert, update, or delete lifecycle rows.

Rationale: cross-table invariants, authorization, locking, and idempotency need one transactional boundary.

Trade-off: migrations and RPC contracts require more design and testing than simple client-side table calls.

### 5. Idempotency keys

Every lifecycle mutation accepts a caller-provided idempotency key. A repeated request by the same authenticated user with the same operation and key returns the original response without applying the transition again.

Rationale: retries after timeouts are normal for browser clients and must not create duplicate segments or transitions.

Trade-off: the database must retain request records and reject reuse of a key for a different operation or payload.

### 6. Historical editing scope

V1 history editing is limited to notes and focus ratings. Advanced timestamp, subject, topic, segment, and status editing is deferred.

Rationale: unrestricted historical correction can violate lifecycle invariants and needs a separate audit model.

Trade-off: users cannot correct every historical mistake in V1.

### 7. Permanent session deletion

Session deletion is permanent in V1 and requires ownership. It deletes the session and its segments through a secured RPC using a transaction and cascading foreign keys.

Rationale: this is simple and provides a clear user-controlled deletion path.

Trade-off: deleted history cannot be recovered; confirmation is required in the UI.

### 8. Timezone-aware analytics splitting

Segment durations are split at local calendar boundaries in the profile's supported IANA timezone. The resulting portions are attributed to the corresponding local date, week, or month.

Rationale: a focus block spanning midnight must contribute accurately to both local calendar periods.

Trade-off: analytics queries and tests are more complex, especially around daylight-saving transitions.

### 9. Live daily goal progress

Daily goal progress includes elapsed time from the currently open focus segment, clearly labeled as live/provisional. Historical finalized analytics use closed focus segments only.

Rationale: the dashboard should reflect current progress while preserving trustworthy historical totals.

Trade-off: the displayed live value can change until the segment is closed.

### 10. Timezone validation

Profile timezones must be supported IANA timezone identifiers. The default is `Asia/Kolkata`. Invalid identifiers are rejected at the service and database boundary where practical.

Rationale: browser-local timezone behavior is not reliable for business rules.

Trade-off: timezone support requires a maintained allowlist/runtime validation strategy.

### 11. Profile signup trigger

A database trigger creates a profile after a new `auth.users` row is created, using the default timezone and daily goal. The signup flow must document recovery if trigger creation fails or a profile is missing.

Rationale: every authenticated user should have a profile without relying on a client redirect completing successfully.

Trade-off: auth and public-schema migrations are coupled and trigger failures need operational monitoring.

### 12. Testing strategy

V1 requires unit tests, SQL/RLS tests, RPC integration tests, concurrency tests, and browser E2E tests. The detailed tools, ownership, and critical cases are defined in `docs/TESTING_STRATEGY.md`.

### 13. Planner period boundaries and history

Planner weeks begin on Monday according to ISO calendar convention. Goal writes are restricted to the current local day or current local Monday in the authenticated profile timezone. Historical and future periods remain readable but are not editable. Changing the current target appends an immutable revision containing the old and new target, period, timestamp, and authenticated user.

Rationale: period alignment must not depend on a trusted browser, and target changes must remain auditable.

Trade-off: users cannot backfill or correct an old goal through the normal RPC; an intentionally reviewed administrative workflow would be required later.

### 14. Planner task idempotency

Task creation requires a client-generated 16–200 character idempotency key scoped to the authenticated user. A canonical request hash is stored with the first successful task response. Reusing the key with the same payload replays the response; reusing it with a different payload returns `IDEMPOTENCY_KEY_REUSED`. Task deletion is retry-safe and returns an explicit `deleted` boolean.

Rationale: browser retries and concurrent clicks must not create duplicate planned work.

Trade-off: idempotency records are retained after task deletion so replay semantics remain durable. The original response is a historical snapshot and is marked `taskDeleted` on replay; it is never treated as a live task.

### 15. Planner client key association

The planner associates a task-create idempotency key with the canonical, validated payload. An unchanged failed submission reuses its key; editing any field invalidates the pending attempt and the next submission receives a new key. Successful creation clears the attempt state.

Rationale: retries must be safe without allowing two distinct user submissions to share a key.

Trade-off: a user who changes a failed submission must intentionally submit it as a new request.

## Remaining approval decisions

1. The exact supported IANA timezone allowlist/version and how it is updated.
2. The production email-verification and password-reset policy.
3. Whether permanent deletion requires an additional account-level confirmation beyond the session confirmation dialog.
4. The production observability provider and alert thresholds for failed signup triggers/RPC failures.

These do not block contract drafting, but they must be approved before release configuration and final UX implementation.
