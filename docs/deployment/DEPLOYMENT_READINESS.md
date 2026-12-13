# Deployment Readiness

## Hosting and data
- Target repository: `withheldmaheem/MessHomie`.
- Hosting target: Vercel, pending Git provider authorization for the `withheldmaheem` namespace.
- Database/auth/storage: a dedicated Supabase organization and project for MessHub. Never reuse CampusConnect.
- Default business timezone: `Asia/Dhaka`; timestamps stored in UTC.

## Free-tier guardrails
- Do not provision paid resources or enable paid add-ons without explicit approval.
- Confirm current provider quotas and commercial-use terms before selecting a production plan.
- Free-tier limits are not an availability or backup guarantee. Define export/backup and recovery procedures before real financial data is entered.

## Environment variables
Use server-only environment variables for Supabase service-role credentials and other secrets. Browser bundles may contain only the Supabase project URL and publishable/anon key, protected by RLS. Validate required variables at startup and never commit `.env` files.

## Push notification scheduling
- Deploy both `dispatch-notification-push` and `dispatch-notification-outbox` Edge Functions.
- Configure `APP_ORIGIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` as Edge Function secrets; expose only `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to the browser.
- Enable the Supabase `pg_cron`, `pg_net`, and Vault extensions on the dedicated MessHub project.
- Store the service-role key in Vault as `messhub_service_role_key`; never put it in a client bundle or a committed migration.
- Schedule `dispatch-notification-outbox` every minute with an HTTP POST to `/functions/v1/dispatch-notification-outbox`, using `Authorization: Bearer <service-role-key>` read from Vault. Verify delivery and stale-subscription cleanup before release.

## Release gates
1. Lint, typecheck, unit and integration tests pass.
2. RLS tenant-isolation and maker-checker tests pass against a dedicated test database.
3. Playwright smoke tests pass at mobile and desktop viewports.
4. No secrets or sensitive records in client logs, analytics or service-worker caches.
5. Migration backup/rollback and restore process documented.
6. Preview deployment verified before production promotion.
7. Production monitoring, error reporting and rollback owner assigned.

## Current blockers
- Vercel currently exposes only the `marufallammahim` GitHub namespace; `withheldmaheem` is not yet connected to Vercel.
- Supabase currently exposes only the `CampusConnect` organization. A separate MessHub organization/project is required.
- No deployment has been attempted and no paid resource has been created.
- Background push outbox code is implemented, but scheduled invocation and real VAPID delivery remain unverified until the dedicated Supabase project exists.
