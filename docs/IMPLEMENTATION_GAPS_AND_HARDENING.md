# MessHomie implementation gaps and hardening status

Baseline: `main` at `98f25c0859535e4206f100c1aef4f07fa57dba8e`.
Work branch: `fix/mainline-hardening`.
Full audit: [AUDIT_REPORT.md](AUDIT_REPORT.md).

A page or SQL table alone is not evidence that a feature is complete. This inventory separates source implementation from test and production acceptance.

## Implemented source areas

- Tenant membership, roles, invitations, username login, manager appointments and owner controls.
- Meal entries, meal patterns, meal cutoff settings, guest meal records and meal correction request/review actions.
- Expense/deposit submissions, maker-checker approval, integer-paisa ledger, month freeze/reopen and settlement generation.
- Bazar lists, assignments, purchase cost capture, receipt upload and expense submission.
- Notices, polls, events, maintenance tickets, leave requests, disputes, bills, budgets and document storage.
- Messaging, read receipts/reactions, push subscriptions and notification outbox functions.
- Receipt OCR draft flow, personal audit export, PWA registration and offline message draft UI.

The module registry currently advertises 25 modules, each backed by a dedicated App Router page. A regression test now verifies unique module IDs/URLs and route-page existence.

## Business rules confirmed

- Guest meal units are attributed to the member who records the guest meal (`guest_meals.created_by`) in meal-weighted expense allocation.
- Monthly manager voting remains advisory; the Owner retains final appointment authority.
- Custom allocation weights are per expense, not reusable monthly presets.

## Implemented on this branch

- Direct client writes to finance accounts are revoked; account creation is routed through an audited manager RPC.
- Deposit insert identity is bound to the authenticated member.
- Poll close/options validation and leave self-review prevention are enforced by database triggers.
- Private chat edit/delete RPCs require conversation membership.
- Generic ledger reversal requires an open accounting month, rejects settlement-transfer reversals, and marks linked source expense/deposit as reversed.
- Push delivery is tracked per notification/device so a partial device failure remains retryable without resending to already delivered devices.
- Read notifications older than 24 hours are cleaned during outbox dispatch.
- CSV formula-like values are neutralized; tests cover dangerous cells.
- Bazar date defaults use Asia/Dhaka and currency formatting uses integer paisa.
- Custom expense split supports manager-configured member weights and exact largest-remainder paisa allocation; guest meal units are attributed to the recording host in meal-weighted splits.
- Budget Planner reports approved actual spend and category variance, supports historical month selection and unbudgeted spend, and sends one-time over-budget notifications.
- Recurring bill reminders generate the next monthly/quarterly/yearly occurrence after payment and enqueue due notifications through the outbox.
- Username login uses database-backed per-username/per-IP rate limits.
- A module registry regression test checks every advertised route.

## Remaining gaps and release blockers

1. **Dependency security and reproducibility:** latest audit reports 14 vulnerabilities (8 moderate, 4 high, 2 critical). ExcelJS/Unzipper, PostCSS via Next, Vitest/Tinypool and Zod are among affected dependency paths. There is no committed npm lockfile. Patch compatible dependencies, generate the lockfile in CI, verify with `npm ci`, and rerun tests/build/audit. Do not blindly force major upgrades.
2. **Authenticated browser journeys:** existing Playwright coverage is public/auth smoke, not full tenant-authenticated journeys. Add tests for tenant isolation, invitations, username throttling, meal cutoff/corrections/guest meals, Bazar-to-expense, finance approvals/reversal/settlement, bills, budgets, handover, messaging, storage and push.
3. **Database negative paths:** extend SQL integration coverage for cross-tenant access, deposit impersonation, poll close bypass, leave self-review, account direct mutation, private chat access, storage ownership, ledger source reconciliation and recurring-bill idempotency.
4. **Notification scheduling:** GitHub Actions workflow requires repository secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Presence has not been verified. Live inbox/push delivery, retries and stale-subscription cleanup remain unverified.
5. **Production migrations/functions:** migrations 038–041 and updated Edge Function versions remain branch-only. Apply only after dependency and test gates pass; deploy functions from the same reviewed commit.
6. **Governance election lifecycle:** current voting is advisory. A binding election requires an eligible-voter snapshot, quorum, close time, immutable results and audit trail.
7. **Custom allocation presets:** reusable monthly presets are not implemented; current weights are configured per expense.

## Verification snapshot

- CI run `49082339158` passed lint, typecheck, unit tests, database migration/security regression, Edge Function typecheck, browser smoke/accessibility and production build.
- CI run `49082614188` completed the diagnostic dependency audit and found the 14 vulnerabilities above. Passing non-security CI steps does not clear the release blocker.
- Production migrations 038–041 and matching Edge Function updates have not been deployed.
- `main` remains unchanged; PR #2 remains Draft.

## Deployment gates

1. Resolve critical/high dependency findings and commit a reproducible lockfile.
2. Pass lint, typecheck, unit tests, migration smoke/security regression, Edge Function typecheck, Playwright and production build.
3. Add and run authenticated E2E tests for critical financial and tenant workflows.
4. Apply migrations 038–041 sequentially to the target Supabase project.
5. Deploy the updated `username-login`, `dispatch-notification-outbox` and `dispatch-notification-push` functions from the same commit; verify secrets.
6. Configure and verify scheduler invocation and live notification delivery.
7. Verify the latest Vercel Preview on mobile and desktop. Production remains on its configured branch until separately approved.
