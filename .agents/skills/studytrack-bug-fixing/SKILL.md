---
name: studytrack-bug-fixing
description: Diagnose and fix StudyTrack defects by reproducing behavior, identifying the root cause, applying a minimal targeted fix, and verifying regressions. Use when an existing feature is broken or behaves incorrectly; do not use for new feature design or read-only review.
---

# StudyTrack Bug Fixing

## Use this skill when

Use it for a reproducible defect, failed check, runtime error, data mismatch,
security issue, or regression. For new functionality, use
`studytrack-feature-development`; for assessment without edits, use
`studytrack-code-review`.

## Workflow

1. **Understand**
   - Read `AGENTS.md`, `docs/agents/ORCHESTRATOR.md`, and relevant specialist
     guidance before editing.
   - Reproduce the bug and capture the exact input, environment, error, and
     expected behavior.
   - Inspect logs, implementation, contracts, tests, and data flow.
2. **Plan**
   - Separate confirmed facts from assumptions.
   - Identify the root-cause hypothesis, smallest affected scope, acceptance
     criteria, risks, and validation needed.
   - Ask before expanding into schema, contract, or ownership changes.
3. **Implement**
   - Confirm the root cause before editing.
   - Apply the smallest targeted fix and preserve existing architecture,
     security, ownership, and user data.
   - Add a focused regression test when practical.
4. **Validate**
   - Reproduce the original case and run the regression test.
   - Run relevant lint, typecheck, tests, and build checks.
   - Never claim success without actual command output.
   - Do not run migrations, resets, hosted database tests, or deployments
     without explicit authorization.
5. **Review**
   - Inspect the complete diff for regressions, security issues, contract
     drift, unintended data access, and unrelated user changes.
   - Check edge cases and document any unresolved warnings or limitations.
6. **Deliver**
   - Report reproduction steps, expected versus actual behavior, root cause,
     fix, exact files, commands, actual results, remaining risks, and commit /
     push status.

## Safety boundaries

Do not guess at database state, weaken RLS, bypass secured RPCs, expose
secrets, discard unrelated changes, or broaden the fix without approval.
