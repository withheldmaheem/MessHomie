# MessHub — Smart Mess & Shared Living Management

MessHub is a multi-tenant platform for managing shared living and mess operations. One account can belong to and manage multiple messes, with strict tenant isolation.

## Product principles

- Multi-tenant by design: every business record is scoped to a mess.
- Invite-only onboarding with expiring, revocable, one-time invitation tokens.
- Owner-controlled governance; monthly manager voting is advisory and the Owner retains final appointment authority.
- Maker-checker financial approvals: a submitter cannot approve their own transaction.
- Exact financial arithmetic: integer paisa, integer milli-meal units, deterministic allocation, append-only ledger and reversals.
- Asia/Dhaka business calendar; UTC timestamps.
- Bengali and English; accessible, responsive UI; purple/lavender light and dark themes.
- Offline drafts only. No offline financial posting/approval and no cached financial data or Wi-Fi credentials.

## Current status

This repository is at the foundation stage. The platform architecture, security model and implementation sequence are being established on `feat/messhub-platform-foundation`. Production features are not considered complete until implementation, automated tests, tenant-isolation/RLS tests and browser smoke tests pass.

## Planned stack

- Next.js App Router + TypeScript
- Supabase Auth, PostgreSQL, Row Level Security and Storage
- Zod validation and server-side authorization
- Vitest for unit/integration tests; Playwright for browser smoke tests
- PWA support with conservative offline caching

## Local development

The application scaffold and environment template will be added in the implementation phase. Never commit secrets. Use a separate Supabase organization/project for MessHub; do not reuse the CampusConnect project.

## Documentation

- [Architecture](docs/architecture/ARCHITECTURE.md)
- [Security and financial invariants](docs/architecture/SECURITY_AND_FINANCIAL_INVARIANTS.md)
- [Roadmap](docs/roadmap/ROADMAP.md)
- [Deployment readiness](docs/deployment/DEPLOYMENT_READINESS.md)
