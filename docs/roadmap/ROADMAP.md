# Implementation Roadmap

A phase is complete only when code, migrations, RLS, automated tests, security review and relevant browser smoke tests are present.

| Phase | Scope | Exit evidence |
|---|---|---|
| 0. Foundation | Repo/tooling, app shell, env validation, CI, theme, i18n | Clean install/build/lint/typecheck and responsive shell |
| 1. Identity & tenancy | Auth, profiles, messes, memberships, invite-only onboarding | Two-tenant RLS isolation tests; single-use invite tests |
| 2. Governance | Owner, First/Second Manager, Member, Archived Member; advisory vote | Authorization matrix and role-transition audit tests |
| 3. Meals | Patterns, manual meal toggles, attendance, corrections | Cutoff/timezone and milli-unit arithmetic tests |
| 4. Finance core | Accounts, deposits, expenses, approvals, ledger, split policies | Maker-checker, append-only and exact allocation tests |
| 5. Month close | Monthly overview, freeze/reopen, settlement | Reproducible settlement and period immutability tests |
| 6. Daily operations | Bazar, feed, notices, polls, utilities, events, leave, maintenance | Per-module CRUD/RLS and mobile smoke tests |
| 7. Communication | Private/group messages, notifications, bill reminders | Access-control, delivery and accessibility tests |
| 8. Advanced tools | Budget planner, OCR draft, documents, disputes, audit | Upload policies, OCR human approval and dispute audit tests |
| 9. PWA & quality | Installability, safe offline drafts, accessibility, performance | Offline security review, Lighthouse and device smoke tests |
| 10. Release | Production env, backups, monitoring, deployment | No critical/high findings; restore and rollback rehearsal |

## Current execution

The repository contains only a placeholder README at baseline. The foundation branch is being used to establish architecture and security contracts before implementing vertical slices. No production feature should be represented as implemented until its exit evidence exists.
