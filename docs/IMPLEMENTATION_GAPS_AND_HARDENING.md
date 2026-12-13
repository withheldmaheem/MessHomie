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
| Custom expense allocation | Enum value exists in the database; the finance UI exposes equal and meal-weighted only. | Per-member custom weights table, manager/member weight editor, validation, atomic allocation posting and tests. The Bazar Server Action no longer accepts the unsupported custom value. |
| Guest meal cost attribution | Guest meal rows and UI exist. | Guest units are not part of the expense allocation calculation. Define whether guests are charged to the host, a guest account, or distributed, then include that rule in settlement and tests. |
| Recurring bill reminders | Bill reminder CRUD/status UI exists. | Recurrence rules, due-date generation, reminder dispatch, retry, timezone/Dhaka boundary tests and cancellation lifecycle. |
| Budget variance reporting | Monthly category budget create/read UI exists. | Actual approved expenses grouped by category, variance/remaining amount, over-budget alerts and historical month selection. |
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

## Deployment gates

1. CI must pass lint, typecheck, unit tests, full migration smoke test, SQL regression tests, Edge Function typecheck, Playwright and production build.
2. Apply the new migration to Supabase before deploying the updated outbox function.
3. Deploy the four Edge Functions from the same commit and verify required Supabase secrets.
4. Configure GitHub repository Actions secrets for the scheduled outbox workflow.
5. Verify the Vercel Git integration creates a preview deployment for this branch. Production deployment remains tied to the configured production branch; do not merge to `main` without a separate approval.
