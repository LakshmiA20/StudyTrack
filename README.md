# StudyTrack --- Agentic Development Starter Kit

This kit is the source of truth for building StudyTrack with multiple
Codex agents.

## Stack

-   Web: Next.js App Router + TypeScript
-   UI: Tailwind CSS + shadcn/ui + Lucide React
-   Backend/data: Supabase PostgreSQL + Supabase Auth + Row Level
    Security
-   Supabase integration: `@supabase/supabase-js` and `@supabase/ssr`
-   Charts: Recharts
-   Validation: Zod
-   Package manager: pnpm workspaces
-   Deployment: Vercel
-   Future mobile: React Native + Expo + TypeScript

## How to use this kit

1.  Create a new Git repository named `studytrack`.
2.  Copy the contents of this kit into the repository root.
3.  Open the repository in Codex.
4.  Give the Orchestrator prompt in `docs/agents/ORCHESTRATOR.md` to the
    main Codex agent.
5.  Ask it to read `AGENTS.md` and all relevant docs before changing
    files.
6.  Let the orchestrator create the initial workspace and settle
    contracts before parallel implementation.
7.  Start the specialist agents using their prompts in `docs/agents/`.
8.  Require every agent to report changed files, commands run, test
    results, assumptions, and unresolved issues.

## Important

Do not launch all agents into unconstrained implementation
simultaneously. First agree on the domain model, database contract,
TypeScript types, and RPC signatures. The orchestrator owns integration
and resolves conflicts.

## Included files

-   `AGENTS.md`: repository-wide engineering rules
-   `docs/PRODUCT_REQUIREMENTS.md`: product scope and acceptance
    criteria
-   `docs/ARCHITECTURE.md`: system architecture and boundaries
-   `docs/DATABASE_SCHEMA.md`: database model and invariants
-   `docs/API_CONTRACTS.md`: service and RPC contracts
-   `docs/DESIGN_SYSTEM.md`: visual direction and UX principles
-   `docs/IMPLEMENTATION_PLAN.md`: phased execution plan
-   `docs/PROJECT_STRUCTURE.md`: intended monorepo structure
-   `docs/agents/*.md`: copy-ready prompts for five agents
