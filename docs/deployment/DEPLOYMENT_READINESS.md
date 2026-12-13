# Deployment Readiness

## Hosting and data

- Repository: `withheldmaheem/MessHomie`.
- Fix branch: `fix/mainline-hardening`; PR #2 is Draft. The `main` branch remains unchanged.
- Hosting: Vercel project `messhomie`; verify the latest branch Preview before promotion.
- Database/auth/storage: user-authorized reuse of Supabase project `dtroepfbsssmnlpqndfq` (`ap-northeast-2)). The project dashboard display name may still show Campus Connect.
- Production database has migrations through 037 applied (37 migrations). Migrations 038–041 exist only on the Fix branch and have not been applied.
- Default business timezone: `Asia/Dhaka`; timestamps are stored in UTC.

## Free-tier guardrails

- Do not provision paid resources or enable paid add-ons without explicit approval.
- Confirm current provider quotas and commercial-use terms before selecting a production plan.
- Free-tier limits are not an availability or backup guarantee. No backup was created at the user's earlier direction; define export/recovery procedures before entering real financial data.

## Environment variables

Use server-only environment variables for Supabase service-role credentials and other secrets. Browser bundles may contain only the Supabase project URL and publishable/anon key, protected by RLS. Validate required variables at startup and never commit `.env` files.

## Edge Functions and notification scheduling

Four Edge Function names exist in the project: `invite-register`, `username-login`, `dispatch-notification-push`, and `dispatch-notification-outbox`. The deployed versions predate the latest Fix-branch changes. The updated `username-login`, `dispatch-notification-outbox` and `dispatch-notification-push` code must be deployed after the required database migrations.

Required Edge Function secrets include `APP_ORIGIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`. Secret presence must be verified without printing secret values. Expose only `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to the browser.

The GitHub Actions scheduler requires repository secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; their presence has not been verified. Do not store service-role credentials in client code or committed migrations. Verify scheduler runs, outbox processing, inbox delivery, push delivery and stale-subscription cleanup.

## Release gates

1. Resolve dependency vulnerabilities and commit a lockfile; `npm ci` must be reproducible.
2. Lint, typecheck, unit tests, SQL migration/security tests, Edge Function typecheck, Playwright and production build pass.
3. Add authenticated browser journeys for critical tenant, meal, finance, governance, messaging and document workflows.
4. Verify tenant isolation and negative-path RLS/security tests against the target database.
5. Apply migrations 038–041 sequentially and verify resulting schema/functions/policies.
6. Deploy matching Edge Function versions and verify required secrets/scheduler.
7. Verify the latest Vercel Preview at mobile and desktop viewports.
8. Document rollback/export and recovery before production promotion.
9. Production promotion or merge to `main` requires separate explicit approval.

## Current blockers

- Dependency audit on CI reports 14 findings: 2 critical, 4 high and 8 moderate. The repository has no committed `package-lock.json`.
- Authenticated end-to-end test coverage is incomplete; current Playwright tests are smoke tests.
- Migrations 038–041 have not been applied to Production.
- Updated Edge Function versions have not been deployed.
- GitHub scheduler secrets and live VAPID/outbox delivery have not been verified.
- A latest Preview for the final Fix-branch commit must be checked after the audit/test commits.
- No production promotion or merge has occurred.
