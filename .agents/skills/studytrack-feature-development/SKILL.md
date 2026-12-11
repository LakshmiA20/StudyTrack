---
name: studytrack-feature-development
description: Implement StudyTrack features through repository-aware planning, contract coordination, focused changes, validation, and delivery reporting. Use when adding or extending product functionality; do not use for isolated bug diagnosis or read-only code review.
---

# StudyTrack Feature Development

## Use this skill when

Use it for a new feature, endpoint, page, workflow, database capability, or
cross-package enhancement. For a defect with expected behavior already defined,
use `studytrack-bug-fixing`; for read-only assessment, use
`studytrack-code-review`.

## Workflow

1. **Understand**
   - Read `AGENTS.md` first and follow it as the engineering constitution.
   - Read `docs/agents/ORCHESTRATOR.md` and the relevant specialist guidance.
   - Inspect existing implementation, contracts, dependencies, tests, and
     behavior before proposing edits.
2. **Plan**
   - Define scope, acceptance criteria, affected files, dependencies, risks,
     and validation commands.
   - Coordinate table fields, RPC signatures, response shapes, domain types,
     and ownership before parallel work.
3. **Implement**
   - Make the smallest maintainable change using the existing stack and
     architecture.
   - Respect specialist ownership; avoid unrelated refactoring.
   - Use secured RPCs for lifecycle mutations and never expose service-role
     credentials.
   - Add or update focused tests for the changed behavior.
4. **Validate**
   - Run relevant `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`
     checks, plus targeted tests.
   - Never claim a check passed unless it actually ran successfully.
   - Do not run migrations, resets, hosted database tests, or deployments
     without explicit authorization.
5. **Review**
   - Inspect the complete Git diff and preserve unrelated user changes.
   - Check contracts, security, RLS, authorization, ownership, error handling,
     regressions, and unresolved warnings.
6. **Deliver**
   - Report the implementation, exact files, commands, actual results, risks,
     limitations, and whether changes were committed or pushed.

## Safety boundaries

Stop and ask when requirements conflict with `AGENTS.md`, contracts are
missing, ownership is ambiguous, or a destructive/external operation requires
new authorization.
