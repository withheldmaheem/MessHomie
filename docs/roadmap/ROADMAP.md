# MessHomie Implementation Roadmap

A phase is complete only when source code, migrations, RLS, automated tests, security review and relevant browser smoke tests are present. Production acceptance is tracked separately from source implementation.

| Phase | Scope | Current evidence / remaining exit work |
|---|---|---|
| 0. Foundation | Repo/tooling, app shell, env validation, CI, theme, i18n | App Router, TypeScript, CI, shell and localization exist; dependency lockfile and reproducible clean install remain open. |
| 1. Identity & tenancy | Auth, profiles, messes, memberships, invite-only onboarding | Auth, tenant context, memberships and invitations exist; authenticated cross-tenant browser journeys and one-time invite acceptance E2E remain open. |
| 2. Governance | Owner, First/Second Manager, Member, Archived Member; advisory vote | Owner controls, manager appointments and advisory governance exist; a binding election lifecycle is explicitly not part of current policy. |
| 3. Meals | Patterns, manual meal toggles, attendance, corrections | Meal entries, patterns, cutoff, guest meals and corrections exist; authenticated cutoff/correction/guest attribution E2E remains open. |
| 4. Finance core | Accounts, deposits, expenses, approvals, ledger, split policies | Maker-checker, integer-paisa ledger, custom per-expense allocation and reversals exist; authenticated end-to-end finance journeys remain open. |
| 5. Month close | Monthly overview, freeze/reopen, settlement | Month-period and settlement source exists; authenticated period-close and reconciliation E2E remains open. |
| 6. Daily operations | Bazar, feed, notices, polls, utilities, events, leave, maintenance | Dedicated pages/actions and RLS exist; per-module negative-path and mobile journeys need broader coverage. |
| 7. Communication | Private/group messages, notifications, bill reminders | Messaging, inbox, push and outbox source exist; updated functions, scheduler secrets and live delivery verification remain open. |
| 8. Advanced tools | Budget planner, OCR draft, documents, disputes, audit | Source flows exist; upload ownership, authenticated OCR review, export and dispute audit E2E remain open. |
| 9. PWA & quality | Installability, safe offline drafts, accessibility, performance | PWA/offline draft and browser smoke checks exist; broader device, accessibility and performance acceptance remains open. |
| 10. Release | Production env, backups, monitoring, deployment | Not release-ready: dependency advisories, lockfile, migrations 038–041, function deployment, scheduler and authenticated E2E gates remain. |

## Current execution

The current engineering work is isolated to `fix/mainline-hardening`. PR #2 remains Draft and `main` remains unchanged. See [the full audit](../AUDIT_REPORT.md) for specific findings and acceptance criteria. Do not represent a source-present feature as production-complete until its test and deployment evidence exists.
