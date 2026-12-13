# MessHomie feature completion matrix

Audit branch: `audit/role-feature-completion`
Current audit scope: 25 registered workspace modules, App Router pages/server actions, current Supabase schema/RLS catalogue, migrations and integration tests.

This matrix distinguishes source implementation from verified behavior. A route existing is not proof of complete acceptance.

| Module / feature | Source status | Role boundary | Current test / acceptance status |
|---|---|---|---|
| Overview | Implemented | Active mess members | Route exists; dashboard data still needs authenticated journey coverage |
| Meals | Implemented | Members submit own meals/guests/corrections; managers configure patterns/settings and review corrections | SQL integration covers cutoff, pattern permission and guest allocation; authenticated browser journey open |
| Bazar | Implemented | Members create/participate; assigned member or manager updates purchases; managers assign lists | RPC/RLS-backed; full member-to-expense E2E open |
| Finance | Implemented | Members submit/view; managers review others/create accounts; Owner controls period and settlement generation | SQL integration covers ledger and allocations; full authenticated maker-checker journey open |
| Community feed | Implemented | Members publish; manager visibility is RLS-filtered | Tenant/visibility policy inspected; browser journey open |
| Notices | Implemented | Members read/acknowledge; managers publish | RLS inspected; browser journey open |
| Polls | Implemented | Active members create/vote; database validates options and closing time | SQL guard exists; browser journey open |
| Messages | Implemented | Only conversation participants can read/write; Manager/Owner do not bypass private membership | RLS and RPC membership checks inspected; attachment/read-receipt E2E open |
| Utilities | Implemented | Members read/reveal mess Wi-Fi data; managers manage records | Secret retrieval RPC checks active membership; device/browser test open |
| Events | Implemented | Members create events and RSVP | Tenant RLS inspected; browser journey open |
| Members | Implemented | Active members see same-mess directory; Owner controls offboarding | Owner offboarding RPC; direct role-escalation SQL tests added |
| Documents | Implemented | Members read all-members documents; managers upload and access manager-visible documents | RLS/storage path policies inspected; upload/download E2E open |
| Maintenance | Implemented | Members report/view; managers update status | RLS and server action guards inspected; browser journey open |
| Budget planner | Implemented | Members read; managers create/update | Branch migration 039/041 adds actuals/history/overage alerts; not in Production yet |
| Bill reminders | Implemented | Members read; managers manage; service scheduler enqueues due notifications | Recurrence and due notification SQL tests; live scheduler not verified |
| Leave calendar | Implemented | Members submit own; managers review others; no self-review | Database trigger/RLS regression exists; browser journey open |
| Disputes | Implemented | Members open/view own; managers resolve | RLS and server guard inspected; browser journey open |
| Notifications | Implemented | Each member reads/updates own inbox and push subscription | Outbox/device retry logic exists; live delivery and scheduler secrets not verified |
| Manager dashboard | Implemented | Owner and active Managers only | Server route guard; direct URL E2E still required |
| Manager nominations | Implemented | Active members nominate and vote; vote is advisory | RPC/RLS inspected; binding election intentionally not implemented |
| Invitations & member lifecycle | Implemented | Owner/Managers invite/revoke; only Owner offboards | Server guard and RPC inspected; one-time redemption E2E open |
| Receipt OCR | Implemented | Member owns drafts; Owner/Managers can review/accept | Draft ownership RLS and manager RPC inspected; OCR browser journey open |
| Reports & audit | Implemented | Personal statement/export scoped to signed-in member | Source queries personal records; export tests present; browser export check open |
| Manager handover | Implemented | Owner creates; incoming Managers/Owner can accept; Managers read | RPC and route guards inspected; handover E2E open |
| Owner control | Implemented on audit branch | Owner only: rename mess, appoint managers, offboard members, period and settlement authority | Server/RLS guards inspected; Owner browser journey open |

## Cross-cutting verification

- **Role resolution:** fixed on this branch. `getUserMesses()` filters membership rows to the authenticated user's own `user_id`; this prevents a regular member from inheriting the Owner role from another member's directory row. A regression test covers the query filter.
- **Navigation:** fixed on this branch. Module registry marks member/manager/owner access; navigation now uses the active role.
- **Direct URL access:** Owner, Manager, Invitations and Handover server routes check role. Tests must still verify these denials with real authenticated users.
- **Database:** Production catalogue inspection found 48/48 public tables with RLS enabled and 0 without RLS. RLS is enabled, not forced; privileged service-role operations intentionally use trusted server paths.
- **SECURITY DEFINER:** Production inspection found no EXECUTE grant to `anon`. Sensitive RPCs inspected check membership/role/actor before writes.
- **Current active role:** Owner is permanent; Manager appointment is scoped to the active Dhaka calendar month; expired Manager falls back to member.
- **CI:** latest audited code commit passed npm ci, 0-vulnerability npm audit, lint, typecheck, unit tests, PostgreSQL/RLS integration, Edge Function typecheck, production build, and browser smoke/accessibility tests. Later documentation-only commits will rerun CI.
- **Production:** 37 migrations are applied. Migrations 038–041 are branch-only. Updated Edge Functions and notification scheduler delivery remain unverified.

## Explicitly incomplete / not assumed

1. Full authenticated browser E2E for each role and all critical workflows.
2. Binding manager election lifecycle (eligible voter snapshot, quorum, close, immutable result). Current vote is advisory.
3. Reusable monthly custom-allocation presets. Current allocation weights are per expense.
4. Live notification/push scheduler delivery and verification of required GitHub Actions/VAPID secrets.
5. Production application of migrations 038–041 and deployment of the matching Edge Function code.
6. Broader Owner controls not defined in the current product/schema (ownership transfer, permanent mess deletion, subscription/billing management, arbitrary timezone/currency changes).

## Completion rule

The source inventory is not a 100% acceptance claim. Each item closes only after its member/Manager/Owner access tests, database negative paths, browser journey and target-environment deployment checks pass.
