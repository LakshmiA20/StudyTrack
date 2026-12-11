# Database Schema — StudyTrack V1

This document is the normative relational model. Migrations must implement and test it; prose is not a substitute for executable migration review.

## Conventions

- PostgreSQL `uuid` values use `gen_random_uuid()` unless supplied by Auth.
- All timestamps are `timestamptz` and are stored in UTC.
- All user-owned rows contain `user_id` or use `profiles.id` as the owner.
- Clients use camelCase domain models; database columns use snake_case.
- Lifecycle timestamps are assigned by PostgreSQL, never by the browser.

## Tables

### `profiles`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null | PK; FK `auth.users(id)` `ON DELETE CASCADE` |
| `display_name` | `text` | nullable | Trimmed and length-limited at the boundary |
| `timezone` | `text` | not null, `'Asia/Kolkata'` | Supported IANA identifier |
| `daily_goal_minutes` | `integer` | not null, `300` | Positive and within the product maximum |
| `created_at` | `timestamptz` | not null, `now()` |  |
| `updated_at` | `timestamptz` | not null, `now()` | Controlled profile mutation only |

An `AFTER INSERT` trigger on `auth.users` creates this row. A protected repair operation is safe to rerun if signup succeeds but the trigger does not create a profile.

### `subjects`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null, generated | PK |
| `user_id` | `uuid` | not null | FK `auth.users(id)` `ON DELETE CASCADE` |
| `name` | `text` | not null | Trimmed and non-empty |
| `normalized_name` | `text` | not null | Canonical case/whitespace form |
| `color` | `text` | nullable | Validated presentation color when supplied |
| `is_archived` | `boolean` | not null, `false` | Cannot be selected for new focus segments |
| `created_at` | `timestamptz` | not null, `now()` |  |
| `updated_at` | `timestamptz` | not null, `now()` |  |

PK `id`; unique `(user_id, normalized_name)`; unique `(id, user_id)` for ownership FKs; index `(user_id, is_archived, normalized_name)`.

### `locations`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null, generated | PK |
| `user_id` | `uuid` | not null | FK `auth.users(id)` `ON DELETE CASCADE` |
| `name` | `text` | not null | Trimmed and non-empty |
| `normalized_name` | `text` | not null | Canonical case/whitespace form |
| `is_archived` | `boolean` | not null, `false` | Cannot be selected for new sessions |
| `created_at` | `timestamptz` | not null, `now()` |  |
| `updated_at` | `timestamptz` | not null, `now()` |  |

PK `id`; unique `(user_id, normalized_name)`; unique `(id, user_id)`; index `(user_id, is_archived, normalized_name)`. Location use is optional.

### `study_goals`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null, generated | PK; unique with `user_id` for composite references |
| `user_id` | `uuid` | not null | FK `auth.users(id)` `ON DELETE CASCADE` |
| `period_type` | `text` | not null | `daily` or `weekly`; weekly periods start Monday |
| `period_start` | `date` | not null | Current local day or current local Monday when written |
| `target_minutes` | `integer` | not null | 1 through 10,080 |
| `created_at` | `timestamptz` | not null, `now()` |  |
| `updated_at` | `timestamptz` | not null, `now()` |  |

Unique `(user_id, period_type, period_start)`; indexes support owner, period, and descending date queries. Browser writes are revoked. Goal writes use `upsert_study_goal` and historical/future periods cannot be modified.

### `study_goal_revisions`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null, generated | PK |
| `goal_id` | `uuid` | not null | Composite FK with `user_id` to `study_goals` |
| `user_id` | `uuid` | not null | FK `auth.users(id)`; RLS owner |
| `period_type` | `text` | not null | Copied from the goal |
| `period_start` | `date` | not null | Copied from the goal |
| `previous_target_minutes` | `integer` | not null | Previous target, 1 through 10,080 |
| `new_target_minutes` | `integer` | not null | New target, 1 through 10,080 and different from previous |
| `changed_at` | `timestamptz` | not null, `clock_timestamp()` | Server timestamp |
| `changed_by` | `uuid` | not null | Authenticated user; must equal `user_id` |

Only authenticated owners can read revisions through RLS. Direct writes are revoked; revisions are appended by `upsert_study_goal`.

### `study_tasks` planner additions

`description` is nullable and at most 2,000 trimmed characters. `topic` is nullable and at most 200 trimmed characters. `due_at` is nullable and must be finite. Existing constraints continue to enforce estimated duration, priority, status, completion timestamp, and composite subject ownership.

### `study_task_idempotency`

This server-only table stores `(user_id, key, request_hash, task_id, response_json, created_at, task_deleted_at)` with primary key `(user_id, key)`. `task_id` is nulled and `task_deleted_at` is set after a successful task deletion; the immutable `response_json` snapshot remains. A check constraint requires either a live task reference or a deletion timestamp. RLS is enabled and browser roles have no privileges. It is written only inside `create_study_task` and the secured task-delete RPC.

### `study_sessions`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null, generated | PK |
| `user_id` | `uuid` | not null | FK `auth.users(id)` `ON DELETE CASCADE` |
| `location_id` | `uuid` | nullable | Composite FK `(location_id, user_id)`; null is valid |
| `status` | `text` | not null | Check: `active`, `paused`, `completed` |
| `started_at` | `timestamptz` | not null | Server timestamp |
| `ended_at` | `timestamptz` | nullable | Required only for completed; must be >= start |
| `notes` | `text` | nullable | Trimmed and length-limited |
| `created_at` | `timestamptz` | not null, `now()` |  |
| `updated_at` | `timestamptz` | not null, `now()` |  |

Constraints/indexes: unique `(id, user_id)`; open statuses require null `ended_at`, completed requires non-null `ended_at`; partial unique index on `user_id` where status is `active` or `paused`; index `(user_id, started_at DESC)`.

### `study_segments`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `id` | `uuid` | not null, generated | PK |
| `user_id` | `uuid` | not null | Must match owning session |
| `session_id` | `uuid` | not null | Composite FK `(session_id, user_id)` |
| `subject_id` | `uuid` | nullable | Composite FK `(subject_id, user_id)`; required for focus, forbidden for break |
| `segment_type` | `text` | not null | Check: `focus`, `break` |
| `topic` | `text` | nullable | Allowed for focus; null for break |
| `started_at` | `timestamptz` | not null | Server timestamp; ordered within session |
| `ended_at` | `timestamptz` | nullable | Null or >= start |
| `focus_rating` | `smallint` | nullable | Null or integer 1–5; only closed focus segments |
| `notes` | `text` | nullable | Trimmed and length-limited |
| `created_at` | `timestamptz` | not null, `now()` |  |
| `updated_at` | `timestamptz` | not null, `now()` |  |

Constraints/indexes: focus requires subject and break forbids subject/topic/rating; partial unique index on `session_id` where `ended_at IS NULL`; indexes `(user_id, started_at DESC)`, `(session_id, started_at)`, and `(subject_id, started_at)`.

### `idempotency_keys`

| Column | Type | Nullability/default | Rules |
|---|---|---|---|
| `user_id` | `uuid` | not null | FK `auth.users(id)` `ON DELETE CASCADE` |
| `operation` | `text` | not null | Approved lifecycle operation |
| `key` | `text` | not null | Client-generated, bounded length |
| `request_hash` | `text` | not null | Hash of canonical arguments |
| `response_json` | `jsonb` | not null | Original successful response |
| `created_at` | `timestamptz` | not null, `now()` |  |

Primary key `(user_id, operation, key)`. Reuse with a different request hash returns `IDEMPOTENCY_KEY_REUSED` and does not mutate data.

## Ownership and mutation permissions

RLS is enabled on every table. Policies restrict reads to `user_id = auth.uid()`; profiles use `id = auth.uid()`. Composite ownership FKs prevent cross-user references.

Browser roles may select through RLS. Lifecycle tables do not grant browser `INSERT`, `UPDATE`, or `DELETE`. Approved mutations use authenticated, hardened RPCs with explicit grants, ownership checks, row locks, fixed `search_path`, and validated arguments. Subject, location, profile, history-note/rating, and permanent-delete mutations also use controlled RPCs. The service role is server-only.

## Lifecycle invariants

RPC transactions and tests enforce: active means one open focus segment; paused means one open break segment; completed means no open segment. The one-open-session index prevents concurrent open sessions.

## Analytics

Closed segments are authoritative. An open focus segment is included only in explicitly live/provisional dashboard goal progress. Analytics split segment durations at local calendar boundaries in the profile's IANA timezone and convert local boundaries to UTC for filtering.

## Hardening additions

The database validates profile timezone values against pg_timezone_names; the default remains Asia/Kolkata.

Deferred constraint triggers enforce the lifecycle cross-row invariants: active means one open focus segment, paused means one open break segment, and completed means no open segment. A segment cannot start before its session or end after a completed session.

Lifecycle RPCs perform an idempotency lookup before locking and repeat the lookup after acquiring the per-user profile lock. Identical concurrent requests therefore replay the first successful response rather than fail on the post-transition state. Request hashes are SHA-256 hashes of canonical JSON with trimmed nullable text values.
