# Full Source, Feature and Production Integrity Audit

Date: 2026-12-13  
Repository: `withheldmaheem/MessHomie`  
Audit branch: `audit/full-source-feature-integrity`  
Production baseline: `main` at `009a8e480da744330084ab9e768f3ba88e5a6699`  
Production Supabase project: `dtroepfbsssmnlpqndfq`

## Scope and method

Current audit-branch inventory: 171 tracked files, 25 registered workspace modules, 27 App Router page files (including the generic fallback), 22 Server Action files, 44 SQL migration files and 4 Supabase Edge Functions.

Reviewed:
- Module registry, role resolver, middleware, tenant context and Supabase server/client setup.
- Authentication actions and sign-in/sign-up paths.
- All 22 workspace Server Action files.
- 20 form-heavy module pages for submit controls, feedback and role-dependent visibility, plus dashboard quick links, Setup, Manager, Members, Reports and the generic module fallback.
- All four Edge Function source files and relevant Production deployed function snapshots.
- Migrations 038–043 and Production migration/schema/function state.
- CI and manual Production deployment workflows.
- Supabase Security/Performance/Health advisors, all 105 Production public-table RLS policy expressions at a structural level, and client-executable SECURITY DEFINER function guard patterns.

This is a staged audit, not a claim that every visual component, SQL policy semantic, device interaction and authenticated user journey has completed manual acceptance. Remaining work is listed below.

## Confirmed findings

### P0 — Production schema and application source are out of sync

Repository contains migrations 038–044, but Production has only migrations through 037.

Read-only Production schema probes confirmed these are absent:
- `expense_custom_weights`
- `push_delivery_attempts`
- `budget_actuals`
- `username_login_rate_limits`
- `bill_reminders.recurrence_frequency`
- `budgets.overage_notified_at`
- RPCs `set_expense_custom_weights`, `enqueue_due_bill_notifications`, `consume_username_login_limits` and `clear_username_login_limit`

Consequences:
1. The original Bills page selected recurrence columns that do not exist in Production. The audit branch now retries the legacy column query and hides recurrence controls until migration 039 is present. One-time reminders remain readable/creatable; recurring requests are rejected with an explicit message until the schema exists.
2. Custom expense allocation was originally offered by the Finance UI, but Production lacks its weights table and configuration RPC. The audit branch now detects this schema gap, hides the custom split option, blocks custom submissions and prevents impossible approvals while preserving other Finance operations.
3. The repository's updated username-login Edge Function requires a rate-limit RPC that is absent in Production.
4. Updated push dispatch source requires the per-device delivery-attempts table that is absent in Production.
5. Updated outbox source calls `enqueue_due_bill_notifications()`, which is absent in Production.
6. Production Edge Function version-6 snapshots do not contain the repository's newer rate-limit, per-device retry or due-bill dispatch logic. Deployed source and repository source are not the same release.

**Release rule:** do not deploy the new Edge Function source or claim these features are live until migrations 038–044 and their matching functions are reviewed, applied/deployed in order, and verified together. No Production changes were made during this audit.

### P1 — Private conversation authorization fix is present in source migrations but not Production

Production's currently applied `edit_messhub_message` and `delete_messhub_message` SECURITY DEFINER function definitions do not both enforce conversation membership:
- `delete_messhub_message` allows a manager in the mess to delete a message without checking that the manager belongs to that private conversation.
- `edit_messhub_message` checks sender identity but not current conversation membership.

Migration 038 replaces these functions with conversation-membership checks. Because migration 038 is not applied in Production, the corrected privacy boundary is not active there yet.

### P1 — Push authorization header parser bug fixed on this audit branch

The repository's `dispatch-notification-push` source used a regex that matched a literal backslash-s sequence rather than whitespace when stripping the `Bearer ` prefix. The audit branch extracts the token in a tested helper, uses that helper in the Edge Function, and runs Deno tests in CI. This is branch-only; no Edge Function was deployed to Production.

### P1 — Recurring bill creation did not persist recurrence settings; fixed on this audit branch

The bill creation action validated recurrence controls but omitted both recurrence columns from the insert payload. The audit branch persists frequency/end date, validates a real calendar date and rejects an end date before the initial due date. It also includes a backward-compatible pre-039 fallback for one-time reminders.

### P1/P2 — Supabase advisor findings

Latest Production advisor snapshot reports:

| Finding | Count | Assessment |
|---|---:|---|
| Leaked-password protection disabled | 1 | Enable after compatibility review of the current password policy. |
| RLS auth init-plan inefficiency | 48 | Rewriting repeated auth calls as scalar subqueries preserves predicates while avoiding row-by-row re-evaluation. |
| Authenticated-executable SECURITY DEFINER functions | 37 | Not automatically vulnerabilities; each must be checked for caller, tenant, role, state transition, search_path and grants. |
| Multiple permissive policies | 19 advisor findings | PostgreSQL combines permissive policies with OR. Catalog grouping found two overlapping command/table groups: one exact duplicate INSERT policy and one pair of different UPDATE predicates. Authenticated UPDATE privilege on `bazar_lists` is revoked by migration 028; the exact duplicate INSERT policy is removed in migration 042. Re-run the advisor after the migration is applied. |
| Unindexed foreign keys | 152 | Prioritize hot tenant joins and delete/update paths; do not blindly add 152 indexes without query-plan review. |
| Duplicate indexes | 2 | Catalog inspection confirmed two redundant standalone unique indexes; migration 044 drops only those duplicates and retains the composite unique indexes referenced by foreign keys. |
| Unused indexes | 3 | Do not drop based on a short observation window; compare workload/query plans first. |

A structural scan of all 105 public RLS policies found each policy uses at least one user, tenant-membership, role or conversation-membership guard pattern. This does not replace semantic negative-path testing. The Production catalog contains 54 SECURITY DEFINER functions; all 54 have a configured `search_path`. Of these, 37 are executable by `authenticated`, and none are executable by `anon`. A static guard-pattern scan found `meal_cutoff_passed(mess_id,date,slot)` as the only authenticated-executable function without a caller/tenant guard pattern. Migration 043 revokes direct client execution of this internal helper; trusted SECURITY DEFINER callers retain owner execution. A full semantic review of the remaining 36 is still required.

### P1/P2 — Date/time and client/server state mismatches

- Poll `closes_at` was submitted as a timezone-less browser `datetime-local` string and could be interpreted as UTC instead of Bangladesh time. The audit branch now uses a shared Asia/Dhaka-to-UTC converter, rejects past deadlines and displays the timezone in the form. Events and bill reminders use the same tested converter.
- Push disable previously ignored the server-side subscription deletion result and then unsubscribed locally, allowing a stale server row. The client now checks both server deletion and browser unsubscription before reporting the device disabled.
- Excel export used an over-escaped digit regex, so paisa values were emitted as text cells; negative values were also excluded. The numeric-cell matcher now supports signed integers.

### P2 — Action feedback and error observability

- Invitation revocation and Owner offboarding previously ignored mutation/RPC errors. The audit branch now returns explicit success/error navigation states, displays accessible feedback, and blocks self-offboarding from the action.
- Push subscription removal now returns failure when the database delete fails; the browser control respects that result.
- Some notification/outbox writes (including delivery-attempt upserts and retention cleanup) still do not inspect returned database errors. These need further idempotency/retry tests.
- Authentication errors remain intentionally generic to avoid account enumeration; normal workspace operations should provide safe actionable feedback.

### P2 — Deployment gate

The full PR CI workflow runs PostgreSQL migration/RLS tests, Edge Function typecheck, browser smoke/accessibility and production build. The manual Production workflow previously reran only npm audit, lint, typecheck and unit tests before deploy. On this audit branch it now requires successful full CI for the exact selected main SHA and checks out that exact SHA. The audit branch pins the Vercel CLI to `69.1.0`, the version recorded in the last successful Production deployment logs, to make the CLI step reproducible.

## Source fixes committed on this branch

1. Extracted and corrected Push Edge Function Bearer token parsing; added Deno tests and CI execution.
2. Persisted recurring bill frequency/end-date fields; added real calendar-date and date-order validation.
3. Added a pre-039 Bills page/action fallback so one-time reminders remain available while recurrence is disabled until migration 039.
4. Added explicit invitation revocation and Owner offboarding success/error outcomes, accessible page feedback and self-offboarding protection.
5. Made push subscription removal report database failures; the browser control now checks the server result before local unsubscribe.
6. Rejected invalid budget month query parameters.
7. Added exact-commit full-CI gating, exact-SHA checkout and pinned Vercel CLI `69.1.0` to manual Production deployment.
8. Added migration 042 to rewrite all 48 identified `auth.uid()` RLS predicates as scalar subqueries without changing authorization logic; removed the exact duplicate `bazar_lists_member_insert` policy.
9. Added migration 043 to revoke direct client execution of the internal `meal_cutoff_passed()` SECURITY DEFINER helper.
10. Added module-registry role enforcement to the generic workspace fallback route.
11. Centralized Asia/Dhaka local date-time conversion for poll deadlines, events and bills, with regression tests.
12. Corrected Excel export numeric-cell detection for positive and negative paisa amounts.\n13. Finance now gracefully disables custom allocations until the required table/RPC migration is available, without breaking other Finance actions.\n14. Migration 044 removes the two confirmed standalone duplicate unique indexes while preserving the FK-backed composite indexes; regression assertions verify both sides.\n15. Dashboard quick-access links now use the active role's visible-module registry, so regular members no longer see Manager-only shortcuts.\n16. Sign-in, sign-up and password-recovery forms now show pending/disabled submit states instead of appearing unresponsive.\n17. Database security regression tests now assert that both message edit and delete RPCs enforce conversation membership.

## Production findings deliberately not changed

- No Production migration was applied.
- No Production Edge Function was deployed.
- No Production Auth setting, table, policy, index or user record was changed.
- No Vercel Production deployment was started.
- `main` was not modified.

## Remaining audit and remediation work

1. Complete manual review of every remaining component and interaction, including keyboard, mobile and failure states.
2. After migrations 042–044 are separately approved/applied, re-run Supabase advisors and verify all 48 init-plan findings clear; re-evaluate the remaining multiple-permissive-policy findings.
3. Complete semantic review of all 37 client-callable SECURITY DEFINER functions and verify each caller, tenant, role, state transition, search_path and grant.
4. Inspect all 152 unindexed foreign keys against existing indexes and query plans; add only justified indexes.
5. Add authenticated Playwright journeys for Member, Manager and Owner, including cross-tenant negative paths, private messages, invitation lifecycle, meal cutoff/corrections, Bazar-to-expense, maker-checker finance, settlement, bills, budgets, OCR and documents.
6. Add tests for push delivery-attempt persistence failures, stale subscriptions, retry idempotency and scheduler authorization.
7. Reconcile Production migrations/functions only after a separately approved release plan and verified rollback/backward-compatibility checks.
8. Update older audit/feature matrix documents; their branch names, baselines and dependency statements no longer match current repository state.

## Acceptance criteria

The audit is complete only when every module/action has a documented expected role, direct-route/RPC/RLS negative-path test, successful user journey, responsive interaction check and deployment compatibility check against the exact Production migration/function version. Passing lint/typecheck alone is not sufficient.
