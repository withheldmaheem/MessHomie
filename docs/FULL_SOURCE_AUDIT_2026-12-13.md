# Full Source, Feature and Production Integrity Audit

Date: 2026-12-13
Repository: `withheldmaheem/MessHomie`
Audit branch: `audit/full-source-feature-integrity`
Audit base: PR #4 head `ee87f5e7c4ccc7dc667b5251f1a97e6a035c4e55`
Production baseline: `main` at `009a8e480da744330084ab9e768f3ba88e5a6699`
Production Supabase project: `dtroepfbsssmnlpqndfq`

## Scope and method

Current audit-branch inventory: 169 tracked files, 25 registered workspace modules, 27 App Router page files (including the generic fallback), 22 Server Action files, 43 SQL migration files and 4 Supabase Edge Functions. Also reviewed unit tests, Playwright tests, GitHub Actions workflows, package/lock files and architecture/role/security documentation.

Reviewed in this pass:
- Module registry, role resolver, middleware, tenant context, Supabase server/client setup.
- Authentication actions and sign-in/sign-up paths.
- All 22 workspace Server Action files; 20 form-heavy module pages were also scanned for submit controls, feedback and role-dependent visibility. Specific checks included meals, finance, bazar, bills, budget, notifications, messages, invitations, documents, disputes, events, feed, governance, handover, leave, maintenance, notices, polls, OCR, reports and utilities.
- All four Edge Function source files and relevant Production deployed function snapshots.
- Migrations 038–041 and Production migration/schema/function state.
- CI and manual Production deployment workflows.
- Supabase Security/Performance/Health advisors and selected SECURITY DEFINER function definitions.

This is a staged audit, not a claim that every visual component and every SQL policy has completed manual line-by-line acceptance. Remaining work is listed below and must close before calling the repository 100% audited.

## Confirmed findings

### P0 — Production schema and application source are out of sync

Repository contains migrations 038–041, but Production has only migrations through 037.

Read-only Production schema probes confirmed all of the following are absent:
- `expense_custom_weights`
- `push_delivery_attempts`
- `budget_actuals`
- `username_login_rate_limits`
- `bill_reminders.recurrence_frequency`
- `budgets.overage_notified_at`
- RPCs `set_expense_custom_weights`, `enqueue_due_bill_notifications`, `consume_username_login_limits` and `clear_username_login_limit`

Observable consequences:
1. The current Bills page originally selected `recurrence_frequency` and `recurrence_until`. On Production, those columns do not exist, so the query failed. The audit branch now retries with legacy columns and hides recurrence controls until the migration exists; one-time reminders can still be read/created. Recurring requests are rejected with an explicit message until migration 039 is applied.
2. Custom expense allocation is offered by the Finance UI, but Production lacks its weights table and configuration RPC. The manager cannot configure/approve that workflow.
3. The repository's updated username-login Edge Function requires the rate-limit RPC, which is absent in Production.
4. Updated push dispatch source requires the per-device delivery-attempts table, which is absent in Production.
5. Updated outbox source calls `enqueue_due_bill_notifications()`, which is absent in Production.
6. The current Production Edge Function version-6 snapshots do not contain the repository's newer rate-limit, per-device retry or due-bill dispatch logic. Deployed source and repository source are not the same release.

**Release rule:** do not deploy the new Edge Function source or claim these features are live until migrations 038–041 and their matching functions are reviewed, applied/deployed in order, and verified together. No Production changes were made during this audit.

### P1 — Private conversation authorization fix is present in source migrations but not Production

Production's currently applied `edit_messhub_message` and `delete_messhub_message` SECURITY DEFINER function definitions do not both enforce conversation membership:
- `delete_messhub_message` allows a manager in the mess to delete a message without checking that the manager belongs to that private conversation.
- `edit_messhub_message` checks sender identity but not current conversation membership.

Migration 038 replaces these functions with conversation-membership checks. Because migration 038 is not applied in Production, the corrected privacy boundary is not active there yet.

### P1 — Push authorization header parser bug fixed on this audit branch

The repository's `dispatch-notification-push` source used a regex that matched a literal backslash-s sequence rather than whitespace when stripping the `Bearer ` prefix. A normal Authorization header could therefore be passed to Supabase Auth with the prefix still attached and rejected.

Fix committed:
- Extracted `extractBearerToken()` into a small helper.
- Replaced the inline parser with the helper.
- Added tests for standard Bearer headers, case-insensitive scheme/whitespace, and malformed/missing headers.
- Added the helper test to CI.

This is a source-branch fix only; no Edge Function was deployed to Production.

### P1 — Recurring bill creation did not persist its recurrence settings; fixed on this audit branch

The bill creation action validated `recurrence_frequency` and `recurrence_until`, and the UI exposed those controls, but the insert payload omitted both columns. The record was always stored with the database default, so the recurrence trigger could not create the next occurrence.

Fix committed:
- Persist `recurrence_frequency` and `recurrence_until`.
- Reject an end date earlier than the initial due date.

This source fix depends on migration 039 being present in the target database.

### P1/P2 — Supabase advisor findings

Latest Production advisor snapshot reports:

| Finding | Count | Assessment |
|---|---:|---|
| Leaked-password protection disabled | 1 | Security setting should be enabled after checking compatibility with current password policy. |
| RLS auth init-plan inefficiency | 48 | Replace row-by-row auth function evaluation with scalar subqueries where semantics remain identical. |
| Authenticated-executable SECURITY DEFINER functions | 37 | Not automatically vulnerabilities; many are intended RPCs. Review each function's caller checks, grants and search_path. |
| Multiple permissive RLS policies | 19 | PostgreSQL combines permissive policies with OR. Review for unintended access widening and consolidate duplicates where safe. |
| Unindexed foreign keys | 152 | Prioritize hot tenant joins and delete/update paths; do not blindly add 152 indexes without query/index review. |
| Duplicate indexes | 2 | Remove one duplicate only after verifying constraints/dependencies. |
| Unused indexes | 3 | Do not drop based on a short observation window; compare workload and query plans first. |

A read-only review of Production SECURITY DEFINER functions found no `anon` EXECUTE grant in the inspected catalog. Several authenticated-callable functions are intentional RPCs and contain caller/role checks. One exception needing explicit review is `meal_cutoff_passed(mess_id,date,slot)`: it is SECURITY DEFINER, executable by authenticated users, and its body does not verify membership. If no client calls it directly, revoke client EXECUTE and keep its internal use through privileged functions.

### P1/P2 — Date/time and client/server state mismatches

- Poll `closes_at` was submitted as a timezone-less browser `datetime-local` string, which could be interpreted as UTC by PostgreSQL instead of Bangladesh time. The audit branch now uses a shared Asia/Dhaka-to-UTC converter, rejects past deadlines and displays the timezone in the form. Events and bill reminders now share the same tested converter.
- Push disable previously ignored the server-side subscription deletion result and then unsubscribed locally, allowing a stale server subscription row. The client now checks both server deletion and browser unsubscription before reporting the device disabled.
- Excel export used an over-escaped digit regex, so paisa values were emitted as text cells; negative values were also excluded. The numeric-cell matcher is corrected for signed integers.

### P2 — Action feedback and error observability

- `revokeInvitation` and invitation-page `offboardMember` return no success/error state and ignore Supabase mutation errors. A failed click can appear successful or unresponsive.
- `removePushSubscription` ignores the delete error and returns success unconditionally.
- Some notification/outbox writes (including delivery-attempt upserts and retention cleanup) do not inspect returned database errors. This can produce inaccurate delivery state, missed retries or duplicate device deliveries under partial failures.
- Many pages intentionally display generic errors; preserve this anti-enumeration behavior for authentication, but add safe, actionable error feedback for normal workspace operations.

### P2 — Deployment gate is weaker than the PR CI gate

The full PR CI workflow runs PostgreSQL migration/RLS tests, Edge Function typecheck, browser smoke/accessibility and production build. The manual Production workflow currently reruns npm audit, lint, typecheck and unit tests, then builds/deploys with Vercel; it does not rerun the PostgreSQL/RLS integration tests, Edge Function typecheck or Playwright/accessibility suite. The Vercel CLI is installed as `vercel@latest`, which is not reproducible.

The Production workflow on this audit branch now requires a successful full CI run for the exact selected main SHA and checks out that exact SHA. A reviewed pinned Vercel CLI version is still required before release.

## Source fixes committed on this branch

1. Push Edge Function Bearer token parsing extracted, corrected and unit-tested.
2. CI now executes the Bearer parser unit tests.
3. Bill recurrence fields are persisted; recurrence end date is validated as a real calendar date and cannot precede the first due date. The Bills page and action now fall back safely to the pre-039 schema for one-time reminders, while explicitly refusing recurring requests until the schema is present.
4. Invitation revocation and Owner offboarding now return explicit success/error outcomes; the page displays accessible status feedback instead of silently ignoring failures.
5. Push subscription removal now reports database failures instead of always returning success.
6. Budget history rejects invalid month numbers in the query string.
7. Manual Production workflow now checks for successful full CI on the exact commit SHA and checks out that exact SHA, rather than resolving the moving `main` branch during a run.

## Production findings deliberately not changed

- No Production migration was applied.
- No Production Edge Function was deployed.
- No Production Auth setting, table, policy, index, or user record was changed.
- No Vercel Production deployment was started.
- `main` was not modified.

## Remaining audit and remediation work

1. Complete manual review of every remaining page/component and all 25 module button/action paths, including keyboard, mobile and failure states.
2. Re-run Supabase advisors after migrations 042–043 are approved/applied; verify all 48 init-plan findings clear and re-evaluate the remaining multiple-permissive-policy findings.
3. Review all 37 client-callable SECURITY DEFINER functions individually; explicitly classify intended RPCs vs internal helpers and verify `auth.uid()`, tenant membership, role, state transition, search_path and grants.
4. Inspect all 152 unindexed foreign keys against actual indexes and query plans; add only justified indexes.
5. Add authenticated Playwright journeys for Member, Manager and Owner, including cross-tenant negative paths, private messages, invitation lifecycle, meal cutoff/corrections, Bazar-to-expense, maker-checker finance, settlement, bills, budgets, OCR and documents.
6. Add tests for push delivery-attempt persistence failures, stale subscriptions, retry idempotency and scheduler authorization.
7. Reconcile Production migrations/functions only after a separately approved release plan and verified rollback/backward-compatibility checks.
8. Update the older audit/feature matrix documents; their branch names, baselines and dependency statements no longer match the current repository state.

## Acceptance criteria

The audit is complete only when every module/action has a documented expected role, direct-route/RPC/RLS negative-path test, successful user journey, responsive interaction check, and a deployment compatibility check against the exact Production migration/function version. Passing lint/typecheck alone is not sufficient.
