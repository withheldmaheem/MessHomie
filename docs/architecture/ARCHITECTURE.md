# MessHub Architecture

## 1. Tenancy and identity

A user identity is global. A user may be a member of multiple messes and may hold different roles in each. Every tenant-owned row carries a non-null `mess_id`; cross-mess reads and writes are denied by PostgreSQL RLS, not merely hidden by UI filters.

Core entities:
- `profiles`: global user profile keyed to `auth.users`.
- `messes`: tenant/workspace and owner.
- `mess_memberships`: user-to-mess relationship and tenant role.
- `mess_invitations`: hashed, one-time, expiring and revocable invitation credentials.
- Tenant modules: meals, meal entries, bazar, notices, polls, utilities, messages, events, expenses, deposits, ledger, settlements, documents, disputes and audit events.

## 2. Roles and governance

Roles: Owner, First Manager, Second Manager, Member, Archived Member. The Owner has final authority and may appoint managers directly. A member vote is a recommendation, not an automatic role grant. Role changes must be audited. Archived members retain only explicitly permitted historical visibility and cannot create new operational records.

## 3. Financial domain

- Store money as integer paisa in BIGINT columns. Never use floating-point for money.
- Store meal weights as integer milli-units.
- Compute proportional allocations with deterministic Largest Remainder allocation so allocated totals equal source totals exactly.
- Ledger entries are append-only. Corrections are compensating reversal entries, never destructive edits.
- Expenses and deposits use maker-checker approval. The actor who submits a transaction cannot approve it.
- Keep reserve/common fund separate from operating balances.
- Support explicit split policies and cash, bank and mobile-wallet accounts.
- Month close freezes a period. Reopen requires authorized action, a reason and an audit record.
- Settlement is a deterministic calculation over approved ledger entries and frozen meal/expense allocations.

## 4. Meal operations

Provide configurable default meal patterns and explicit manual ON/OFF controls for breakfast, lunch and dinner. Meal attendance is represented in integer milli-units, with an auditable correction flow and cutoff policy per mess.

## 5. Application modules

Core: Feed, Meals, Bazar, Notices, Polls, Wi-Fi/utilities, group/private messages, Events, monthly overview, member directory, profile/personal audit, manager dashboard and Owner Control Center.

Advanced: maintenance, bill reminders, leave calendar, budget planner, receipt OCR as an unapproved draft, document vault, dispute/correction center and smart notification center.

## 6. Platform and UX

- Next.js App Router and TypeScript; Supabase Auth/Postgres/RLS/Storage.
- Bengali and English localization.
- Purple/lavender visual system with Light and Dark themes.
- Responsive mobile/tablet/laptop/desktop layouts and keyboard/screen-reader accessibility.
- Dhaka business date calculations use `Asia/Dhaka`; persisted timestamps use UTC.
- PWA installability. Offline support is limited to static shell and non-sensitive drafts. Never queue ledger writes/approvals offline or cache financial records and Wi-Fi credentials.

## 7. Security boundaries

All authorization must be enforced server-side and in RLS. Client-supplied role, mess ID, price, allocation or approval status is untrusted. Secrets remain server-side. Private messages, financial records, documents and audit logs require explicit per-mess policies. Storage object paths must include tenant scope and be protected by Storage policies.

## 8. Delivery strategy

Implement in vertical slices. Each slice includes schema migration, RLS policies, server validation, UI, tests, audit events and docs. Do not mark a feature complete until automated tests and browser smoke tests pass. Keep all work on feature branches; merge only after review and green checks.
