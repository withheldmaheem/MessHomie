# UX, interaction and performance remediation

Base: `main` at `009a8e480da744330084ab9e768f3ba88e5a6699`
Work branch: `quality/ux-interaction-performance`

## Confirmed source findings

1. The workspace shell used a system color-scheme media query for dark palette overrides. That could override the user's explicit theme toggle when the operating system preferred dark mode.
2. The notification realtime client invoked the push-dispatch Edge Function for each incoming notification and refreshed the entire App Router tree. The repository already has a scheduled outbox dispatcher in `.github/workflows/notification-outbox.yml`; client browsers must not run service-role push dispatch.
3. Repeated server-component calls to mess membership and effective-role resolution could repeat the same Supabase reads during one render.
4. Incoming chat messages fetched sender profile and signed attachment URL sequentially, adding avoidable latency to the realtime update.

## Changes on this branch

- Made the mobile navigation state explicit, added accessible controls/labels, Escape-to-close, focus restoration, body scroll locking while the drawer is open, and automatic close after route navigation.
- Scoped dark palette overrides to `html[data-theme="dark"]`, so the user's theme choice wins over the OS preference.
- Added consistent touch interaction, keyboard focus visibility, disabled-state affordance, and mobile header sizing.
- Removed client-side invocation of the push-dispatch Edge Function. The scheduled outbox workflow remains the sole push delivery dispatcher.
- Limited full route refresh to the notification inbox route; background notifications use the existing service worker only when permission is granted.
- Added request-scoped React cache deduplication for membership and effective-role resolution. No cross-request or cross-user cache was introduced.
- Parallelized chat profile lookup and signed-URL creation; removed zero-count reaction entries.

## Safety boundaries

- No changes to `main`.
- No Production deployment.
- No Supabase migrations, SQL writes, or Edge Function deployment.
- No change to tenant, finance, ledger, membership, or role policy.
- Existing role-filtered module registry and server-side route guards are retained.

## Verification required

- GitHub CI: lint, typecheck, unit tests, dependency/security gates, production build, browser smoke/accessibility.
- Review the PR checks before merge.
- Authenticated browser testing for Member, Manager and Owner still requires dedicated non-production test identities and a preview environment that does not point at Production data.
- A real mobile drawer interaction check and production Core Web Vitals trace require browser/performance tooling not connected in this session.
