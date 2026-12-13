# MessHomie implementation gaps and hardening status

Baseline: `main` at `98f25c0859535e4206f100c1aef4f07fa57dba8e`.
Work branch: `fix/mainline-hardening`.

This inventory distinguishes source code that exists from a complete end-to-end workflow. A page or SQL table alone is not evidence that a feature is complete.

## Implemented source areas

- Tenant membership, roles, invitations, username login, manager appointments and owner controls.
- Meal entries, meal patterns, meal cutoff settings, guest meal records and meal correction request/review actions.
- Expense/deposit submissions, maker-checker approval, integer-paisa ledger, month freeze/reopen and settlement generation.
- Bazar lists, assignments, purchase cost capture, receipt upload and expense submission.
- Notices, polls, events, maintenance tickets, leave requests, disputes, bills, budgets and document storage.
- Messaging, read receipts/reactions, push subscriptions and notification outbox functions.
- Receipt OCR draft flow, personal audit export, PWA registration and offline message draft UI.

## Known incomplete or missing workflows

| Feature | Current source evidence | Missing work before it can be called complete |
|---|---|---|
| Custom expense allocation | Implemented on this branch: manager-configured per-member weights, active membership validation, manager-only RLS read, atomic largest-remainder posting and reconciliation assertions. | Still needs product acceptance with real mess data; custom weights are per expense and are not a reusable monthly preset. |
| Guest meal cost attribution | Implemented on this branch: guest units are added to the host creator's meal-weighted share. | Confirm the product policy that the member who records a guest meal is financially responsible for it. |
| Recurring bill reminders | Implemented on this branch: monthly/quarterly/yearly chains, end date in Asia/Dhaka, paid-occurrence next generation, idempotent uniqueness and due notification enqueue. | Requires GitHub scheduler repository secrets and a live end-to-end push/inbox delivery check. |
| Budget variance reporting | Implemented on this branch: approved expenses are grouped by category and shown against planned amount with remaining/over-budget values; members can browse historical months and see unbudgeted categories; Database triggers enqueue one-time over-budget notifications and re-arm alerts when a budget limit is raised. | Needs live notification delivery verification after scheduler setup. |
| Username login protection | Implemented on this branch: database-backed per-username and per-IP throttles, hashed buckets, concurrency serialization and success reset. | Needs production abuse/rate-limit verification after deployment. |
| Automated notification operation | Edge outbox dispatcher exists. The repository did not have a reliable scheduled invocation. | New GitHub scheduler workflow requires repository Actions secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; the new database migration and updated Edge Function must be deployed before it can run. |
| Authenticated E2E coverage | Playwright public/auth smoke tests exist. | Real authenticated journeys for tenant isolation, invite redemption, meal cutoff/corrections, guest meals, Bazar, finance approvals/reversal, settlements, manager handover, messaging, storage and push. |
| Database integration coverage | Tenant RLS integration SQL exists. | Add negative tests for deposit impersonation, poll close bypass, leave self-review, account direct mutation, private chat manager access and ledger reversal/source reconciliation. |
| Custom manager voting | Owner appointment and governance UI exist. | The meaning of `after_vote` must be verified against a complete, enforceable ballot lifecycle (eligible voters, quorum, close time, immutable results and audit); otherwise it is advisory metadata, not an implemented election. |

## Changes in this branch

- Direct client writes to finance accounts are revoked; account creation is routed through an audited manager RPC.
- Deposit insert identity is bound to the authenticated member.
- Poll close/options validation and leave self-review prevention are enforced by database triggers.
- Private chat edit/delete RPCs require conversation membership.
- Generic ledger reversal now requires an open accounting month, rejects settlement-transfer reversals, and marks linked source expense/deposit as reversed.
- Push delivery is tracked per notification/device so a partial device failure remains retryable without resending to already delivered devices.
- Read notifications older than 24 hours are cleaned during outbox dispatch.
- CSV formula-like values are neutralized; tests cover dangerous cells.
- Bazar date defaults use Asia/Dhaka and currency formatting uses integer paisa.
- Custom expense split supports manager-configured member weights and exact largest-remainder paisa allocation; guest meal units are attributed to the recording host in meal-weighted splits.
- Budget Planner reports approved actual spend and category variance, supports historical month selection and unbudgeted spend, and sends one-time over-budget notifications.
- Recurring bill reminders generate the next monthly/quarterly/yearly occurrence after payment and enqueue due notifications through the outbox.
- Username login now uses database-backed per-username/per-IP rate limits.

- Dependency audit currently reports 14 vulnerabilities (8 moderate, 4 high, 2 critical) across ExcelJS/Unzipper, Next/PostCSS, Vitest/Tinypool and Zod; production release is blocked until patched versions and a committed lockfile are verified.

## Deployment gates

1. CI must pass lint, typecheck, unit tests, full migration smoke test, SQL regression tests, Edge Function typecheck, Playwright and production build.
2. Apply the new migration to Supabase before deploying the updated outbox function.
3. Deploy the four Edge Functions from the same commit and verify required Supabase secrets.
4. Configure GitHub repository Actions secrets for the scheduled outbox workflow.
5. Verify the Vercel Git integration creates a preview deployment for this branch. Production deployment remains tied to the configured production branch; do not merge to `main` without a separate approval.
