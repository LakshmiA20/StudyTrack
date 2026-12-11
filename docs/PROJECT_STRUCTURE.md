# Intended Repository Structure

``` text
studytrack/
├── AGENTS.md
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.base.json
├── .gitignore
├── .env.example
│
├── apps/
│   ├── web/
│   │   ├── AGENTS.md
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tsconfig.json
│   │   ├── public/
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (auth)/login/
│   │       │   ├── (auth)/signup/
│   │       │   ├── (dashboard)/
│   │       │   │   ├── layout.tsx
│   │       │   │   ├── dashboard/
│   │       │   │   ├── session/
│   │       │   │   ├── analytics/
│   │       │   │   ├── history/
│   │       │   │   └── settings/
│   │       │   ├── auth/callback/
│   │       │   ├── layout.tsx
│   │       │   ├── page.tsx
│   │       │   └── globals.css
│   │       ├── components/
│   │       │   ├── ui/
│   │       │   ├── layout/
│   │       │   ├── dashboard/
│   │       │   ├── session/
│   │       │   ├── analytics/
│   │       │   ├── history/
│   │       │   └── settings/
│   │       ├── hooks/
│   │       ├── lib/
│   │       │   ├── supabase/
│   │       │   └── utils/
│   │       └── services/
│   │           ├── auth.service.ts
│   │           ├── session.service.ts
│   │           ├── analytics.service.ts
│   │           ├── subject.service.ts
│   │           └── location.service.ts
│   └── mobile/
│       └── README.md
│
├── packages/
│   ├── shared/
│   │   └── src/
│   │       ├── types/
│   │       ├── constants/
│   │       ├── utils/
│   │       └── index.ts
│   └── validation/
│       └── src/
│           ├── session.schema.ts
│           ├── subject.schema.ts
│           ├── location.schema.ts
│           └── index.ts
│
├── supabase/
│   ├── config.toml
│   ├── migrations/
│   ├── tests/
│   └── seed.sql
│
├── docs/
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_CONTRACTS.md
│   ├── DESIGN_SYSTEM.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── PROJECT_STRUCTURE.md
│   └── agents/
│       ├── ORCHESTRATOR.md
│       ├── FRONTEND.md
│       ├── BACKEND.md
│       ├── DATABASE.md
│       └── QA.md
│
└── tests/
    ├── integration/
    └── e2e/
```

## Notes

-   This is the target structure, not a requirement to create every
    empty directory immediately.
-   Do not scaffold the mobile app fully during V1.
-   Keep the workspace simple; only add packages when they contain
    genuinely shared code.
-   The orchestrator may adjust filenames if the change is documented
    and all agents agree.
