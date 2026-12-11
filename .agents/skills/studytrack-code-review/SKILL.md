---
name: studytrack-code-review
description: Perform a read-only StudyTrack code review for correctness, contracts, security, regressions, edge cases, and test evidence. Use when reviewing a diff, pull request, migration, or implementation before merge; do not use to modify files unless explicitly authorized.
---

# StudyTrack Code Review

## Use this skill when

Use it for pull-request review, migration review, security review, or final
readiness assessment. This skill is read-only by default; feature work and bug
fixes belong to the other StudyTrack skills.

## Workflow

1. **Understand**
   - Read `AGENTS.md`, `docs/agents/ORCHESTRATOR.md`, and relevant specialist
     guidance.
   - Inspect the complete Git diff and surrounding implementation, not only
     changed lines.
2. **Plan**
   - Identify review scope, affected contracts, ownership boundaries, risk
     areas, and required evidence.
3. **Review**
   - Check correctness, architecture, contract compatibility, error handling,
     edge cases, maintainability, and regression risk.
   - Check authentication, authorization, RLS, ownership, direct table access,
     secret handling, SECURITY DEFINER functions, search paths, and migrations.
   - Check that tests are meaningful, isolated, and actually executed; do not
     treat documentation as test evidence.
4. **Validate**
   - Run only safe, relevant read-only checks unless the user authorizes more.
   - Never run migrations, resets, hosted database tests, or deployments
     without explicit authorization.
   - Do not introduce Docker-dependent workflows during review.
5. **Deliver**
   - Report findings by severity: Critical, High, Medium, Low, or Informational.
   - Include file paths and line references, evidence, impact, and actionable
     recommendations.
   - Separately report validation commands and actual results, coverage gaps,
     assumptions, and remaining blockers.

## Safety boundaries

Do not edit, overwrite, discard, stage, commit, or push changes unless the user
explicitly authorizes that action. Preserve all unrelated user modifications.
