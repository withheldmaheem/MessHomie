# MessHomie — Smart Mess & Shared Living Management

MessHomie is a multi-tenant platform for managing shared living and mess operations. One account can belong to and manage multiple messes, with strict tenant isolation.

## Product principles

- Multi-tenant by design: every business record is scoped to a mess.
- Invite-only onboarding with expiring, revocable, one-time invitation tokens.
- Owner-controlled governance; monthly manager voting is advisory and the Owner retains final appointment authority.
- Maker-checker financial approvals: a submitter cannot approve their own transaction.
- Exact financial arithmetic: integer paisa, integer milli-meal units, deterministic allocation, append-only ledger and reversals.
- Guest meal units are charged to the member who records the guest meal.
- Asia/Dhaka business calendar; UTC timestamps.
- Bengali and English; accessible, responsive UI; purple/lavender light and dark themes.
- Offline drafts only. No offline financial posting/approval and no cached financial data or Wi-Fi credentials.

## Current implementation status

The repository contains the application shell and dedicated pages/server actions for its advertised modules, Supabase migrations 001–041, four Edge Function source packages, SQL security/integration tests, unit tests and Playwright smoke tests. The current engineering work is isolated to `fix/mainline-hardening`; PR #2 is Draft and `main` is intentionally unchanged.

Source presence is not the same as production acceptance. Remaining release gates include dependency remediation and a committed lockfile, authenticated end-to-end coverage for critical workflows, applying migrations 038–041, deploying the matching Edge Function versions, and verifying scheduled notification delivery.

See:
- [Full source and release audit](docs/AUDIT_REPORT.md)
- [Implementation gaps and hardening](docs/IMPLEMENTATION_GAPS_AND_HARDENING.md)
- [Architecture](docs/architecture/ARCHITECTURE.md)
- [Security and financial invariants](docs/architecture/SECURITY_AND_FINANCIAL_INVARIANTS.md)
- [Roadmap](docs/roadmap/ROADMAP.md)
- [Deployment readiness](docs/deployment/DEPLOYMENT_READINESS.md)

## Local development

Use Node.js and npm. Copy `.env.example` to a local `.env.local` and provide the Supabase project URL and publishable/anon key. Keep service-role credentials server-only and never commit secrets.

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. The repository currently needs a committed lockfile before `npm ci` can be used reproducibly; this is tracked as a release blocker.

Production uses Supabase Auth/PostgreSQL/Storage and Vercel hosting. Do not provision paid resources or promote the Fix branch without explicit approval.
