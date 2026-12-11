# Architecture — StudyTrack V1

## System boundaries

The Next.js web app is the presentation client and delivery framework. Supabase Auth, PostgreSQL, RLS, and secured RPCs are the backend and source of truth. Shared packages contain portable types, validation, and pure calculations; they contain no UI or secrets.

## Complete request and data flow

1. A browser loads a protected App Router page.
2. Next.js server auth utilities read or refresh the Supabase session through @supabase/ssr; middleware and server checks protect routes.
3. Server Components request data through typed service modules. Client Components receive serialized data and handle interaction.
4. Forms validate with shared Zod schemas. Services validate again at the trust boundary and call Supabase with the authenticated user context.
5. Lifecycle actions call a PostgreSQL RPC with an idempotency key. The RPC derives auth.uid(), locks the user/session, checks ownership/state, records or replays the idempotency result, and mutates rows atomically.
6. Constraints, composite ownership FKs, RLS, and RPC logic enforce the model. Browser roles cannot directly mutate lifecycle tables.
7. RPC JSON is mapped by services from snake_case database data to typed camelCase domain data and stable application errors.
8. The UI updates from authoritative timestamps. A timer interval only redraws; it never persists elapsed time.
9. Refresh/reopen calls getOpen and recovers the database-backed active or paused session.
10. Analytics services compute profile-timezone boundaries, split durations at local calendar boundaries, and return typed analytics. Only live dashboard goal progress includes an open focus segment.

## Components

- apps/web: App Router pages, layouts, accessible UI, client hooks, and service adapters.
- packages/shared: domain enums/types, duration and boundary calculations, and pure analytics helpers.
- packages/validation: Zod schemas for lifecycle, settings, subjects, locations, filters, and RPC inputs.
- Web services: auth, session, analytics, subject, location, settings, and history orchestration. Components do not issue ad hoc SQL.
- supabase/migrations: tables, constraints, indexes, signup trigger, RLS, grants, and RPC implementations.
- supabase/tests: SQL/RLS and database integration tests.

## Security

Auth identity always comes from auth.uid(). Every user-owned table has RLS. Composite ownership relationships prevent cross-user references. RPCs have deliberate invoker/definer behavior, fixed search_path, explicit grants, input validation, ownership checks, and row locks. The service-role key is server-only.

## Concurrency and idempotency

The one-open-session partial unique index rejects competing starts. Lifecycle RPCs lock relevant rows before inspecting state. Each operation stores a canonical request hash and JSON response in idempotency_keys; identical retries replay the original response, while changed payloads fail.

## Mobile compatibility

The future Expo client uses the same Auth, RLS, RPCs, database model, and shared portable packages. It does not depend on Next.js route handlers or web-only UI packages.

## Deployment

The web app deploys to Vercel and production data runs on Supabase. Development and production credentials are separate. Auth callback URLs, environment variables, RLS, grants, migrations, and signup-trigger recovery are smoke-tested before release.
